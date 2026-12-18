<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\Coupon;
use App\Models\Product;
use App\Models\Review;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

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
                    'recipient' => 'Cliente Demo',
                    'document_number' => '12345678',
                    'street' => 'Av. Larco 123',
                    'reference' => 'Frente al parque',
                    'district' => 'Miraflores',
                    'province' => 'Lima',
                    'department' => 'Lima',
                    'phone' => '987654321',
                ]);
            }

            $this->seedDemoReviews();

            // Vendedor de prueba para la caja de la tienda física.
            $vendedor = User::firstOrNew(['email' => 'vendedor@tienda.test']);
            if (! $vendedor->exists) {
                $vendedor->fill(['name' => 'Vendedor Demo', 'password' => 'Vendedor12345']);
                $vendedor->role = Role::Vendedor;
                $vendedor->save();
            }

            foreach ([
                ['20100000011', 'Distribuidora Tecnológica del Perú S.A.C.'],
                ['20100000022', 'Importaciones UGREEN Perú S.A.C.'],
                ['20100000033', 'Electro Hogar Mayorista E.I.R.L.'],
            ] as [$ruc, $name]) {
                Supplier::firstOrCreate(['ruc' => $ruc], ['name' => $name, 'address' => 'Lima, Perú']);
            }
        }
    }

    /** Reseñas aprobadas de ejemplo para que el catálogo muestre valoraciones. */
    private function seedDemoReviews(): void
    {
        $comments = [
            'Excelente producto, llegó rápido y bien embalado.',
            'Muy buena calidad por el precio. Lo recomiendo.',
            'Funciona perfecto, fácil de configurar.',
            'Cumple con lo que promete. Buena atención.',
            'Muy satisfecho con la compra, volvería a comprar.',
        ];

        $reviewers = collect(['Ana Torres', 'Luis Ramírez', 'María Quispe', 'Jorge Huamán'])
            ->map(fn (string $name, int $i) => User::firstOrCreate(
                ['email' => 'resena'.($i + 1).'@tienda.test'],
                ['name' => $name, 'password' => Str::random(32)],
            ));

        Product::query()->each(function (Product $product, int $index) use ($reviewers, $comments) {
            // Aproximadamente dos de cada tres productos tienen reseñas.
            if ($index % 3 === 2) {
                return;
            }

            foreach ($reviewers->take(2 + $index % 3) as $i => $user) {
                // user_id y approved no son asignables en masa: se crean sin esa protección solo aquí.
                Review::unguarded(fn () => Review::firstOrCreate(
                    ['user_id' => $user->id, 'product_id' => $product->id],
                    ['rating' => ($index + $i) % 4 === 0 ? 4 : 5, 'comment' => $comments[($index + $i) % count($comments)], 'approved' => true],
                ));
            }
        });
    }
}
