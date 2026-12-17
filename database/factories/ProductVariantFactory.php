<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ProductVariant>
 */
class ProductVariantFactory extends Factory
{
    public function definition(): array
    {
        return [
            'product_id' => Product::factory(),
            'name' => fake()->randomElement(['S', 'M', 'L', 'XL', 'Estándar', '500 ml', '1 L']),
            'sku' => 'SKU-'.Str::upper(Str::random(8)),
            'price' => fake()->randomFloat(2, 15, 900),
            'stock' => fake()->numberBetween(0, 60),
            'weight' => fake()->randomFloat(3, 0.1, 5),
        ];
    }
}
