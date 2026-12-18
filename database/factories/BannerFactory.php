<?php

namespace Database\Factories;

use App\Models\Banner;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Banner>
 */
class BannerFactory extends Factory
{
    public function definition(): array
    {
        return [
            'placement' => 'hero',
            'title' => fake()->sentence(3),
            'link' => '/catalogo',
            'image_path' => 'banners/'.fake()->uuid().'.jpg',
            'image_mobile_path' => null,
            'position' => 0,
            'active' => true,
        ];
    }

    public function strip(): static
    {
        return $this->state(fn () => ['placement' => 'strip']);
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['active' => false]);
    }
}
