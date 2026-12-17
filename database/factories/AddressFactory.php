<?php

namespace Database\Factories;

use App\Models\Address;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Address>
 */
class AddressFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'street' => fake()->streetAddress(),
            'city' => fake()->randomElement(['Miraflores', 'San Isidro', 'Surco', 'Cercado', 'Yanahuara', 'Trujillo']),
            'department' => fake()->randomElement(['Lima', 'Arequipa', 'La Libertad', 'Cusco', 'Piura']),
            'phone' => fake()->numerify('9########'),
        ];
    }
}
