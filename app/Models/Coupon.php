<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['code', 'type', 'discount', 'expires_at'])]
class Coupon extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return [
            'discount' => 'decimal:2',
            'expires_at' => 'datetime',
        ];
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function isValid(): bool
    {
        return $this->expires_at === null || $this->expires_at->isFuture();
    }

    /** Descuento aplicado a un subtotal; nunca mayor que el subtotal. */
    public function discountFor(float $subtotal): float
    {
        $amount = $this->type === 'percent'
            ? $subtotal * min((float) $this->discount, 100) / 100
            : (float) $this->discount;

        return round(min($amount, $subtotal), 2);
    }
}
