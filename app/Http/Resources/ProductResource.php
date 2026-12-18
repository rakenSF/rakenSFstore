<?php

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $variantsLoaded = $this->relationLoaded('variants');
        [$price, $comparePrice] = $this->priceAndComparePrice($variantsLoaded);

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'highlights' => $this->highlights ?? [],
            'active' => $this->active,
            'category' => new CategoryResource($this->whenLoaded('category')),
            'brand' => new BrandResource($this->whenLoaded('brand')),
            // Precio "desde": viene de withMin() en el listado o se calcula con las variantes cargadas.
            'min_price' => $this->when(
                isset($this->variants_min_price) || $variantsLoaded,
                fn () => (float) ($this->variants_min_price ?? $this->variants->min('price')),
            ),
            // Precio anterior y % de descuento de la variante más barata (null si no está en oferta).
            'compare_price' => $comparePrice,
            'discount_percent' => $comparePrice ? (int) round((1 - $price / $comparePrice) * 100) : null,
            'total_stock' => $this->when(
                isset($this->variants_sum_stock) || $variantsLoaded,
                fn () => (int) ($this->variants_sum_stock ?? $this->variants->sum('stock')),
            ),
            'image' => $this->relationLoaded('coverImage')
                ? $this->coverImage?->url()
                : $this->whenLoaded('images', fn () => $this->images->first()?->url()),
            'images' => ProductImageResource::collection($this->whenLoaded('images')),
            'variants' => ProductVariantResource::collection($this->whenLoaded('variants')),
            'specs' => $this->whenLoaded('specs', fn () => $this->specs->map(fn ($spec) => [
                'name' => $spec->name,
                'value' => $spec->value,
            ])->values()),
            'sold_count' => $this->when(isset($this->sold_count), fn () => (int) $this->sold_count),
            'rating' => $this->when(isset($this->approved_reviews_avg_rating), fn () => round((float) $this->approved_reviews_avg_rating, 1)),
            'reviews_count' => $this->whenCounted('approvedReviews'),
            'reviews' => ReviewResource::collection($this->whenLoaded('approvedReviews')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }

    /**
     * Precio "desde" y su precio anterior, solo si este es mayor (hay oferta).
     *
     * @return array{0: ?float, 1: ?float}
     */
    private function priceAndComparePrice(bool $variantsLoaded): array
    {
        if (isset($this->variants_min_price)) {
            $price = (float) $this->variants_min_price;
            $compare = $this->variants_compare_price !== null ? (float) $this->variants_compare_price : null;
        } elseif ($variantsLoaded && $this->variants->isNotEmpty()) {
            $cheapest = $this->variants->sortBy('price')->first();
            $price = (float) $cheapest->price;
            $compare = $cheapest->compare_price !== null ? (float) $cheapest->compare_price : null;
        } else {
            return [null, null];
        }

        return [$price, $compare !== null && $compare > $price ? $compare : null];
    }
}
