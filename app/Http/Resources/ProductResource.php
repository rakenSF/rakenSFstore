<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $variantsLoaded = $this->relationLoaded('variants');

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'active' => $this->active,
            'category' => new CategoryResource($this->whenLoaded('category')),
            'brand' => new BrandResource($this->whenLoaded('brand')),
            // Precio "desde": viene de withMin() en el listado o se calcula con las variantes cargadas.
            'min_price' => $this->when(
                isset($this->variants_min_price) || $variantsLoaded,
                fn () => (float) ($this->variants_min_price ?? $this->variants->min('price')),
            ),
            'total_stock' => $this->when(
                isset($this->variants_sum_stock) || $variantsLoaded,
                fn () => (int) ($this->variants_sum_stock ?? $this->variants->sum('stock')),
            ),
            'image' => $this->whenLoaded('images', fn () => $this->images->first()?->url()),
            'images' => ProductImageResource::collection($this->whenLoaded('images')),
            'variants' => ProductVariantResource::collection($this->whenLoaded('variants')),
            'rating' => $this->when(isset($this->approved_reviews_avg_rating), fn () => round((float) $this->approved_reviews_avg_rating, 1)),
            'reviews_count' => $this->whenCounted('approvedReviews'),
            'reviews' => ReviewResource::collection($this->whenLoaded('approvedReviews')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
