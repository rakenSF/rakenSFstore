<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\CartItem */
class CartItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $variant = $this->variant;
        $product = $variant->product;

        return [
            'id' => $this->id,
            'quantity' => $this->quantity,
            'variant' => [
                'id' => $variant->id,
                'name' => $variant->name,
                'sku' => $variant->sku,
                'price' => (float) $variant->price,
                'stock' => $variant->stock,
            ],
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'active' => $product->active,
                'image' => $product->images->first()?->url(),
            ],
            'line_total' => round((float) $variant->price * $this->quantity, 2),
            'available' => $product->active && $variant->stock >= $this->quantity,
        ];
    }
}
