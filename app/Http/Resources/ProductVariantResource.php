<?php

namespace App\Http\Resources;

use App\Models\ProductVariant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ProductVariant */
class ProductVariantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'sku' => $this->sku,
            'price' => (float) $this->price,
            'compare_price' => $this->compare_price !== null ? (float) $this->compare_price : null,
            'stock' => $this->stock,
            // El costo es información interna: solo lo recibe el administrador.
            'cost' => $this->when((bool) $request->user()?->isAdmin(), fn () => $this->cost !== null ? (float) $this->cost : null),
            'weight' => $this->weight !== null ? (float) $this->weight : null,
            'product' => $this->whenLoaded('product', fn () => [
                'id' => $this->product->id,
                'name' => $this->product->name,
                'slug' => $this->product->slug,
                'active' => $this->product->active,
            ]),
        ];
    }
}
