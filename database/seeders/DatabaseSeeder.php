<?php

namespace Database\Seeders;

use App\Models\Coupon;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            AdminSeeder::class,
            CatalogSeeder::class,
        ]);

        Coupon::firstOrCreate(['code' => 'BIENVENIDA10'], [
            'type' => 'percent', 'discount' => 10, 'expires_at' => now()->addYear(),
        ]);
        Coupon::firstOrCreate(['code' => 'DESCUENTO20'], [
            'type' => 'fixed', 'discount' => 20, 'expires_at' => now()->addMonths(3),
        ]);

        // Cliente de prueba solo en local.
        if (app()->isLocal()) {
            $cliente = User::firstOrCreate(['email' => 'cliente@tienda.test'], [
                'name' => 'Cliente Demo',
                'password' => 'Cliente12345',
                'phone' => '987654321',
            ]);

            if ($cliente->addresses()->doesntExist()) {
                $cliente->addresses()->create([
                    'street' => 'Av. Larco 123',
                    'city' => 'Miraflores',
                    'department' => 'Lima',
                    'phone' => '987654321',
                ]);
            }
        }
    }
}
