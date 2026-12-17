<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\ProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\OrderItem;
use App\Models\Product;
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
            ->with(['category', 'brand', 'images'])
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
                ...collect($data)->except('variants')->all(),
                'slug' => $data['slug'] ?? Slug::unique(Product::class, $data['name']),
            ]);

            foreach ($data['variants'] ?? [] as $variant) {
                $product->variants()->create($variant);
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

        $product->update($data);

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
        return $product->load(['category', 'brand', 'images', 'variants' => fn ($q) => $q->orderBy('id')]);
    }
}
