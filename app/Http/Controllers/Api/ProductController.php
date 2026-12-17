<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductIndexRequest;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProductController extends Controller
{
    public function index(ProductIndexRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $query = Product::query()
            ->active()
            ->whereHas('variants')
            ->with(['category', 'brand', 'images'])
            ->withMin('variants', 'price')
            ->withSum('variants', 'stock')
            ->withAvg('approvedReviews', 'rating')
            ->withCount('approvedReviews');

        if ($q = $filters['q'] ?? null) {
            // Se escapan los comodines de LIKE para que "%" o "_" se busquen literalmente.
            $like = '%'.addcslashes($q, '%_\\').'%';
            $query->where(fn (Builder $w) => $w
                ->where('name', 'like', $like)
                ->orWhere('description', 'like', $like)
                ->orWhereHas('variants', fn (Builder $v) => $v->where('sku', 'like', $like)));
        }

        if ($slug = $filters['category'] ?? null) {
            $category = Category::where('slug', $slug)->first();
            // Una categoría padre incluye los productos de sus subcategorías.
            $query->whereIn('category_id', $category ? $category->descendantIds() : [0]);
        }

        if ($brand = $filters['brand'] ?? null) {
            $query->where('brand_id', $brand);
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

        if ($request->boolean('in_stock')) {
            $query->whereHas('variants', fn (Builder $v) => $v->where('stock', '>', 0));
        }

        match ($filters['sort'] ?? 'newest') {
            'price_asc' => $query->orderBy('variants_min_price'),
            'price_desc' => $query->orderByDesc('variants_min_price'),
            'name' => $query->orderBy('name'),
            default => $query->latest('id'),
        };

        return ProductResource::collection(
            $query->paginate($filters['per_page'] ?? 12)->withQueryString()
        );
    }

    public function show(string $slug): ProductResource
    {
        $product = Product::active()
            ->where('slug', $slug)
            ->with([
                'category.parent', 'brand', 'images', 'variants',
                'approvedReviews' => fn ($q) => $q->with('user:id,name')->latest()->limit(20),
            ])
            ->withAvg('approvedReviews', 'rating')
            ->withCount('approvedReviews')
            ->firstOrFail();

        return new ProductResource($product);
    }
}
