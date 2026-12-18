<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Resources\ProductVariantResource;
use App\Http\Resources\StockMovementResource;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use Illuminate\Http\JsonResponse;

class StockMovementController extends Controller
{
    /** Kardex: movimientos de stock, de un producto o de todos, del más reciente al más antiguo. */
    public function index(AdminListRequest $request): JsonResponse
    {
        $variantId = $request->validated('variant_id');

        $movements = StockMovement::query()
            ->with(['user', 'variant.product'])
            ->when($variantId, fn ($q, $id) => $q->where('variant_id', $id))
            ->when($request->validated('type'), fn ($q, $type) => $q->where('type', $type))
            ->when($request->validated('from'), fn ($q, $from) => $q->whereDate('created_at', '>=', $from))
            ->when($request->validated('to'), fn ($q, $to) => $q->whereDate('created_at', '<=', $to))
            ->latest('id')
            ->paginate($request->perPage(30));

        $variant = $variantId ? ProductVariant::with('product')->find($variantId) : null;

        return response()->json([
            'variant' => $variant ? new ProductVariantResource($variant) : null,
            'data' => StockMovementResource::collection($movements->items()),
            'meta' => [
                'current_page' => $movements->currentPage(),
                'last_page' => $movements->lastPage(),
                'total' => $movements->total(),
            ],
        ]);
    }
}
