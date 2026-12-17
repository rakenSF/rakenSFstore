<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * Único camino para crear el super_admin (el registro público siempre crea clientes).
 * Credenciales desde .env: ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD.
 */
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = env('ADMIN_EMAIL', 'admin@tienda.test');
        $password = env('ADMIN_PASSWORD');

        if (! $password) {
            if (app()->isProduction()) {
                throw new RuntimeException('Define ADMIN_PASSWORD en .env antes de crear el super_admin.');
            }
            $password = 'Admin12345';
        }

        $admin = User::firstOrNew(['email' => $email]);
        $admin->name = env('ADMIN_NAME', 'Administrador');
        $admin->password = $password;
        $admin->role = Role::SuperAdmin;
        $admin->active = true;
        $admin->email_verified_at ??= now();
        $admin->save();
    }
}
