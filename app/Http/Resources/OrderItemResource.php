<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\OrderItem */
class OrderItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'variant_id' => $this->variant_id,
            'product_name' => $this->product_name,
            'product_slug' => $this->whenLoaded('variant', fn () => $this->variant?->product?->slug),
            'product_id' => $this->whenLoaded('variant', fn () => $this->variant?->product_id),
            'sku' => $this->sku,
            'quantity' => $this->quantity,
            'unit_price' => (float) $this->unit_price,
            'line_total' => round((float) $this->unit_price * $this->quantity, 2),
        ];
    }
}
