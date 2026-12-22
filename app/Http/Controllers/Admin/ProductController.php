<?php

namespace App\Http\Controllers\Admin;

use App\Enums\StockMovementType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\ProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\OrderItem;
use App\Models\Product;
use App\Services\StockService;
use App\Support\Slug;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    public function index(AdminListRequest $request): AnonymousResourceCollection
    {
        $products = Product::query()
            ->with(['category', 'brand', 'coverImage'])
            ->withMin('variants', 'price')
            ->withSum('variants', 'stock')
            ->when($request->validated('q'), function ($q, $term) {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where(fn ($w) => $w->where('name', 'like', $like)
                    ->orWhereHas('variants', fn ($v) => $v->where('sku', 'like', $like)));
            })
            ->when($request->validated('category_id'), fn ($q, $id) => $q->where('category_id', $id))
            ->when($request->has('active'), fn ($q) => $q->where('active', $request->boolean('active')))
            ->latest('id')
            ->paginate($request->perPage());

        return ProductResource::collection($products);
    }

    public function store(ProductRequest $request): JsonResponse
    {
        $data = $request->validated();

        $product = DB::transaction(function () use ($data) {
            $product = Product::create([
                ...collect($data)->except(['variants', 'specs'])->all(),
                'slug' => $data['slug'] ?? Slug::unique(Product::class, $data['name']),
            ]);

            foreach ($data['variants'] ?? [] as $row) {
                $variant = $product->variants()->create([...collect($row)->except(['stock', 'cost'])->all(), 'stock' => 0]);
                // El costo no se asigna en bloque: lo mantienen las compras.
                $variant->cost = $row['cost'] ?? null;
                $variant->save();
                if ((int) $row['stock'] > 0) {
                    app(StockService::class)->move($variant, (int) $row['stock'], StockMovementType::Ajuste, null, null, 'Stock inicial');
                }
            }

            if (isset($data['specs'])) {
                $this->syncSpecs($product, $data['specs']);
            }

            return $product;
        });

        return (new ProductResource($this->loadFull($product)))->response()->setStatusCode(201);
    }

    public function show(Product $product): ProductResource
    {
        return new ProductResource($this->loadFull($product));
    }

    public function update(ProductRequest $request, Product $product): ProductResource
    {
        $data = $request->validated();
        if (empty($data['slug'])) {
            unset($data['slug']); // un slug vacío conserva el actual
        }

        DB::transaction(function () use ($product, $data) {
            $product->update(collect($data)->except('specs')->all());

            if (array_key_exists('specs', $data)) {
                $this->syncSpecs($product, $data['specs']);
            }
        });

        return new ProductResource($this->loadFull($product));
    }

    public function destroy(Product $product): JsonResponse
    {
        $hasSales = OrderItem::whereIn('variant_id', $product->variants()->select('id'))->exists();

        if ($hasSales) {
            return response()->json([
                'message' => 'El producto tiene ventas registradas y no se puede eliminar. Desactívalo en su lugar.',
            ], 409);
        }

        $paths = $product->images()->pluck('path');
        $product->delete();

        foreach ($paths as $path) {
            if (! Str::startsWith($path, ['http://', 'https://'])) {
                Storage::disk('public')->delete($path);
            }
        }

        return response()->json(null, 204);
    }

    private function loadFull(Product $product): Product
    {
        return $product->load(['category', 'brand', 'images', 'specs', 'variants' => fn ($q) => $q->orderBy('id')]);
    }

    /**
     * Reemplaza las especificaciones respetando el orden recibido.
     *
     * @param  list<array{name: string, value: string}>  $specs
     */
    private function syncSpecs(Product $product, array $specs): void
    {
        $product->specs()->delete();

        foreach (array_values($specs) as $position => $spec) {
            $product->specs()->create([
                'name' => trim($spec['name']),
                'value' => trim($spec['value']),
                'position' => $position,
            ]);
        }
    }
}
