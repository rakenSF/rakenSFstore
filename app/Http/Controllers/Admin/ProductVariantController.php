<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\VariantRequest;
use App\Http\Resources\ProductVariantResource;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProductVariantController extends Controller
{
    /** Inventario: todas las variantes, ordenadas por stock (las más bajas primero). */
    public function inventory(AdminListRequest $request): AnonymousResourceCollection
    {
        $variants = ProductVariant::query()
            ->with('product')
            ->when($request->validated('q'), function ($q, $term) {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where(fn ($w) => $w->where('sku', 'like', $like)
                    ->orWhereHas('product', fn ($p) => $p->where('name', 'like', $like)));
            })
            ->when($request->validated('low_stock') !== null, fn ($q) => $q->where('stock', '<=', (int) $request->validated('low_stock')))
            ->orderBy('stock')
            ->orderBy('id')
            ->paginate($request->perPage(30));

        return ProductVariantResource::collection($variants);
    }

    public function store(VariantRequest $request, Product $product): JsonResponse
    {
        $variant = $product->variants()->create($request->validated());

        return (new ProductVariantResource($variant))->response()->setStatusCode(201);
    }

    public function update(VariantRequest $request, ProductVariant $variant): ProductVariantResource
    {
        $variant->update($request->validated());

        return new ProductVariantResource($variant->load('product'));
    }

    public function destroy(ProductVariant $variant): JsonResponse
    {
        if ($variant->orderItems()->exists()) {
            return response()->json([
                'message' => 'La variante tiene ventas registradas. Pon su stock en 0 o desactiva el producto.',
            ], 409);
        }

        $variant->delete();

        return response()->json(null, 204);
    }
}
