<?php

namespace App\Http\Resources;

use App\Models\Order;
use App\Models\Purchase;
use App\Models\StockMovement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StockMovement */
class StockMovementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'type_label' => $this->type->label(),
            'quantity' => $this->quantity,
            'stock_after' => $this->stock_after,
            'unit_cost' => $this->unit_cost !== null ? (float) $this->unit_cost : null,
            'note' => $this->note,
            'user' => $this->whenLoaded('user', fn () => $this->user?->name),
            'variant' => $this->whenLoaded('variant', fn () => [
                'id' => $this->variant->id,
                'sku' => $this->variant->sku,
                'name' => $this->variant->name,
                'product' => $this->variant->product?->name,
            ]),
            // Enlace al documento que originó el movimiento (compra o pedido).
            'source' => match ($this->source_type) {
                (new Purchase)->getMorphClass() => ['kind' => 'compra', 'id' => $this->source_id],
                (new Order)->getMorphClass() => ['kind' => 'pedido', 'id' => $this->source_id],
                default => null,
            },
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
