<?php

namespace App\Http\Resources;

use App\Models\CartItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CartItem */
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
                'compare_price' => $variant->compare_price !== null ? (float) $variant->compare_price : null,
                'stock' => $variant->stock,
            ],
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'active' => $product->active,
                'image' => $product->images->first()?->url(),
                'category' => $product->category?->slug,
            ],
            'line_total' => round((float) $variant->price * $this->quantity, 2),
            'available' => $product->active && $variant->stock >= $this->quantity,
        ];
    }
}
