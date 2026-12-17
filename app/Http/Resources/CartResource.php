<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Cart */
class CartResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $subtotalCents = $this->items->sum(
            fn ($item) => (int) round($item->variant->price * 100) * $item->quantity
        );

        return [
            'id' => $this->id,
            'items' => CartItemResource::collection($this->items),
            'items_count' => $this->items->sum('quantity'),
            'subtotal' => $subtotalCents / 100,
        ];
    }

    /** El carrito se crea al vuelo; la respuesta siempre es 200, no 201. */
    public function withResponse(Request $request, $response): void
    {
        $response->setStatusCode(200);
    }
}
