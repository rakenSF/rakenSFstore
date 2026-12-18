<?php

namespace App\Http\Controllers\Admin;

use App\Enums\StockMovementType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\VariantRequest;
use App\Http\Resources\ProductVariantResource;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\StockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ProductVariantController extends Controller
{
    /** Inventario: todas las variantes, ordenadas por stock (las más bajas primero). */
    public function inventory(AdminListRequest $request): AnonymousResourceCollection
    {
        $variants = ProductVariant::query()
            ->with('product')
            ->matchingWords(array_filter(preg_split('/\s+/', trim((string) $request->validated('q')))))
            ->when($request->validated('low_stock') !== null, fn ($q) => $q->where('stock', '<=', (int) $request->validated('low_stock')))
            ->orderBy('stock')
            ->orderBy('id')
            ->paginate($request->perPage(30));

        return ProductVariantResource::collection($variants);
    }

    public function store(VariantRequest $request, Product $product, StockService $stock): JsonResponse
    {
        $data = $request->validated();

        $variant = DB::transaction(function () use ($product, $data, $stock) {
            $variant = $product->variants()->create([...collect($data)->except(['stock', 'cost'])->all(), 'stock' => 0]);
            $variant->cost = $data['cost'] ?? null;
            $variant->save();

            if (($data['stock'] ?? 0) > 0) {
                $stock->move($variant, (int) $data['stock'], StockMovementType::Ajuste, null, null, 'Stock inicial');
            }

            return $variant;
        });

        return (new ProductVariantResource($variant))->response()->setStatusCode(201);
    }

    /** Editar precio, costo o datos. Si cambia el stock, la diferencia queda en el kardex como ajuste. */
    public function update(VariantRequest $request, ProductVariant $variant, StockService $stock): ProductVariantResource
    {
        $data = $request->validated();

        DB::transaction(function () use ($variant, $data, $stock) {
            $variant = ProductVariant::whereKey($variant->id)->lockForUpdate()->firstOrFail();
            $variant->fill(collect($data)->except(['stock', 'cost'])->all());

            if (array_key_exists('cost', $data)) {
                $variant->cost = $data['cost'];
            }
            $variant->save();

            if (isset($data['stock']) && (int) $data['stock'] !== $variant->stock) {
                $stock->move($variant, (int) $data['stock'] - $variant->stock, StockMovementType::Ajuste, null, null, 'Ajuste de inventario');
            }
        });

        $variant->refresh();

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
