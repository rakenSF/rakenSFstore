<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SaleDocumentResource;
use App\Models\SaleDocument;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SaleDocumentController extends Controller
{
    /**
     * Comprobante para ver o imprimir. Lo pueden ver: el administrador, el vendedor que hizo
     * la venta y el cliente dueño del pedido. Para cualquier otro responde 404.
     */
    public function show(Request $request, SaleDocument $document): JsonResponse
    {
        $user = $request->user();
        $order = $document->order;

        $allowed = $user->isAdmin()
            || ($user->isSeller() && $order->seller_id === $user->id)
            || ($order->user_id !== null && $order->user_id === $user->id);

        abort_unless($allowed, 404);

        $document->load(['order.items', 'order.latestPayment', 'order.seller']);

        return response()->json([
            'document' => new SaleDocumentResource($document),
            'company' => config('store.company'),
        ]);
    }
}
