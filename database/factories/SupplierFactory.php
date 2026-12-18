<?php

namespace Database\Factories;

use App\Models\Supplier;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Supplier>
 */
class SupplierFactory extends Factory
{
    public function definition(): array
    {
        return [
            'ruc' => '20'.fake()->unique()->numerify('#########'),
            'name' => fake()->company().' S.A.C.',
            'address' => fake()->address(),
            'phone' => fake()->numerify('9########'),
            'email' => fake()->companyEmail(),
        ];
    }
}
