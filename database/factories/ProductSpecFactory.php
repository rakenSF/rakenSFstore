<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductSpec;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProductSpec>
 */
class ProductSpecFactory extends Factory
{
    public function definition(): array
    {
        return [
            'product_id' => Product::factory(),
            'name' => fake()->randomElement(['Resolución', 'Conectividad', 'Tipo de cámara']),
            'value' => fake()->randomElement(['1080p', '2K', 'WiFi', 'Interior', 'Exterior']),
            'position' => 0,
        ];
    }
}
