<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductIndexRequest;
use App\Http\Resources\ProductResource;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductSpec;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    /** Una especificación aparece como filtro si tiene entre 2 y este número de valores distintos. */
    private const MAX_FACET_VALUES = 12;

    public function index(ProductIndexRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $query = $this->filtered($filters)
            ->with(['category', 'brand', 'coverImage'])
            ->withMin('variants', 'price')
            ->withSum('variants', 'stock')
            ->withAvg('approvedReviews', 'rating')
            ->withCount('approvedReviews')
            // Precio anterior de la variante más barata, para mostrar el descuento en el listado.
            ->addSelect(['variants_compare_price' => ProductVariant::select('compare_price')
                ->whereColumn('product_id', 'products.id')
                ->orderBy('price')
                ->limit(1),
            ]);

        match ($filters['sort'] ?? 'newest') {
            'price_asc' => $query->orderBy('variants_min_price'),
            'price_desc' => $query->orderByDesc('variants_min_price'),
            'name' => $query->orderBy('name'),
            'best_selling' => $query->withSum('orderItems as sold_count', 'quantity')
                ->orderByDesc('sold_count')
                ->orderByDesc('approved_reviews_count')
                ->latest('products.id'),
            default => $query->latest('products.id'),
        };

        return ProductResource::collection(
            $query->paginate($filters['per_page'] ?? 12)->withQueryString()
        );
    }

    /**
     * Opciones de filtro con su cantidad de productos para la búsqueda o categoría actual:
     * marcas, especificaciones (tipo, resolución...) y rango de precios.
     */
    public function facets(ProductIndexRequest $request): JsonResponse
    {
        $filters = $request->safe()->only(['q', 'category']);

        // Se recalculan solo cuando cambia el catálogo (ver Product::flushCatalogCache) o cada 10 min.
        $key = 'catalog:facets:'.Product::catalogVersion().':'.md5((string) json_encode($filters));

        return response()->json(Cache::remember($key, now()->addMinutes(10), fn () => $this->computeFacets($filters)));
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{brands: mixed, specs: mixed, price: array{min: float, max: float}}
     */
    private function computeFacets(array $filters): array
    {
        $productIds = $this->filtered($filters)->select('products.id');

        $brands = Brand::query()
            ->whereHas('products', fn (Builder $p) => $p->whereIn('products.id', $productIds))
            ->withCount(['products' => fn (Builder $p) => $p->whereIn('products.id', $productIds)])
            ->orderByDesc('products_count')
            ->orderBy('name')
            ->get()
            ->map(fn (Brand $brand) => ['id' => $brand->id, 'name' => $brand->name, 'count' => $brand->products_count]);

        $specs = ProductSpec::query()
            ->whereIn('product_id', $productIds)
            ->selectRaw('name, value, COUNT(DISTINCT product_id) as total, MIN(position) as first_position')
            ->groupBy('name', 'value')
            ->orderBy('first_position')
            ->orderBy('value')
            ->get()
            ->groupBy('name')
            ->filter(fn ($values) => $values->count() >= 2 && $values->count() <= self::MAX_FACET_VALUES)
            ->map(fn ($values, $name) => [
                'name' => $name,
                'values' => $values->map(fn ($v) => ['value' => $v->value, 'count' => (int) $v->total])->values()->all(),
            ])
            ->values();

        $prices = ProductVariant::whereIn('product_id', $productIds)
            ->selectRaw('MIN(price) as min, MAX(price) as max')
            ->first();

        return [
            // Solo arreglos simples: la caché no guarda objetos (Collection).
            'brands' => $brands->toArray(),
            'specs' => $specs->toArray(),
            'price' => ['min' => (float) ($prices->min ?? 0), 'max' => (float) ($prices->max ?? 0)],
        ];
    }

    public function show(string $slug): ProductResource
    {
        $product = Product::active()
            ->where('slug', $slug)
            ->with([
                'category.parent', 'brand', 'images', 'specs',
                'variants' => fn ($q) => $q->orderBy('price'),
                'approvedReviews' => fn ($q) => $q->with('user:id,name')->latest()->limit(20),
            ])
            ->withAvg('approvedReviews', 'rating')
            ->withCount('approvedReviews')
            ->firstOrFail();

        return new ProductResource($product);
    }

    /**
     * Productos activos con variantes que cumplen los filtros recibidos.
     *
     * @param  array<string, mixed>  $filters
     */
    private function filtered(array $filters): Builder
    {
        $query = Product::query()->active()->whereHas('variants');

        if ($q = $filters['q'] ?? null) {
            // Se escapan los comodines de LIKE para que "%" o "_" se busquen literalmente.
            $like = '%'.addcslashes($q, '%_\\').'%';
            $fullTextTerms = $this->fullTextTerms($q);
            $query->where(function (Builder $w) use ($like, $fullTextTerms) {
                $w->where('name', 'like', $like)
                    ->orWhereHas('brand', fn (Builder $b) => $b->where('name', 'like', $like))
                    ->orWhereHas('variants', fn (Builder $v) => $v->where('sku', 'like', $like));

                // La descripción es texto largo: en MySQL se busca con el índice FULLTEXT.
                if ($fullTextTerms === null) {
                    $w->orWhere('description', 'like', $like);
                } elseif ($fullTextTerms !== '') {
                    $w->orWhereFullText(['name', 'description'], $fullTextTerms, ['mode' => 'boolean']);
                }
            });
        }

        if ($slug = $filters['category'] ?? null) {
            $category = Category::where('slug', $slug)->first();
            // Una categoría padre incluye los productos de sus subcategorías.
            $query->whereIn('category_id', $category ? $category->descendantIds() : [0]);
        }

        $brandIds = array_filter([...($filters['brands'] ?? []), $filters['brand'] ?? null]);
        if ($brandIds) {
            $query->whereIn('brand_id', $brandIds);
        }

        // Dentro de una misma especificación los valores se combinan con OR; entre especificaciones, con AND.
        foreach ($filters['specs'] ?? [] as $name => $values) {
            $values = array_values(array_filter((array) $values, 'is_string'));
            if ($values) {
                $query->whereHas('specs', fn (Builder $s) => $s->where('name', $name)->whereIn('value', $values));
            }
        }

        if (isset($filters['min_price']) || isset($filters['max_price'])) {
            $query->whereHas('variants', function (Builder $v) use ($filters) {
                if (isset($filters['min_price'])) {
                    $v->where('price', '>=', $filters['min_price']);
                }
                if (isset($filters['max_price'])) {
                    $v->where('price', '<=', $filters['max_price']);
                }
            });
        }

        if (! empty($filters['in_stock'])) {
            $query->whereHas('variants', fn (Builder $v) => $v->where('stock', '>', 0));
        }

        if (! empty($filters['on_sale'])) {
            $query->whereHas('variants', fn (Builder $v) => $v->whereColumn('compare_price', '>', 'price'));
        }

        return $query;
    }

    /**
     * Términos para la búsqueda FULLTEXT en modo booleano: cada palabra es obligatoria y admite
     * terminaciones («camara» encuentra «camaras») y se toma el singular de los plurales. Se quitan los operadores que escriba el
     * usuario. Devuelve null si la base de datos no tiene FULLTEXT (SQLite en los tests).
     */
    private function fullTextTerms(string $q): ?string
    {
        if (! in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true)) {
            return null;
        }

        preg_match_all('/[\p{L}\p{N}]{3,}/u', $q, $matches);

        // Plural simple: «camaras» busca «camara*», que encuentra «cámara» y «cámaras».
        $stem = fn (string $word) => mb_strlen($word) >= 5 && str_ends_with(mb_strtolower($word), 's') ? mb_substr($word, 0, -1) : $word;

        return implode(' ', array_map(fn (string $word) => '+'.$stem($word).'*', array_slice($matches[0], 0, 8)));
    }
}
