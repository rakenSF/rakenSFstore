<?php

namespace App\Models;

use App\Enums\Role;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

// 'role' y 'active' NO son asignables en masa: solo se cambian de forma explícita.
#[Fillable(['name', 'email', 'password', 'phone'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $attributes = [
        'role' => 'cliente',
        'active' => true,
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => Role::class,
            'active' => 'boolean',
        ];
    }

    /**
     * Crea un token de acceso que vence: el personal (admin/vendedor) inicia sesión cada día;
     * los clientes, cada mes. De paso borra los tokens ya vencidos de este usuario.
     */
    public function createSessionToken(string $name = 'spa'): string
    {
        $this->tokens()->where('expires_at', '<', now())->delete();

        $hours = config($this->isStaff() ? 'store.session_hours.staff' : 'store.session_hours.customer');

        return $this->createToken($name, ['*'], now()->addHours($hours))->plainTextToken;
    }

    public function isAdmin(): bool
    {
        return $this->role === Role::SuperAdmin;
    }

    public function isSeller(): bool
    {
        return $this->role === Role::Vendedor;
    }

    /** Personal de la tienda: administradores y vendedores. */
    public function isStaff(): bool
    {
        return $this->isAdmin() || $this->isSeller();
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class);
    }

    public function cart(): HasOne
    {
        return $this->hasOne(Cart::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }
}
