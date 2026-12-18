<?php

namespace App\Models;

use App\Enums\OrderChannel;
use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    // Los pedidos solo se crean desde CheckoutService; nada llega directo del request.
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'channel' => OrderChannel::class,
            'billing' => 'array',
            'shipping_address' => 'array',
            'subtotal' => 'decimal:2',
            'discount' => 'decimal:2',
            'shipping_cost' => 'decimal:2',
            'total' => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function document(): HasOne
    {
        return $this->hasOne(SaleDocument::class);
    }

    /**
     * Estados a los que puede pasar este pedido. Una venta en tienda ya entregada
     * todavía se puede anular (cancelar), lo que devuelve el stock.
     *
     * @return list<OrderStatus>
     */
    public function allowedTransitions(): array
    {
        $allowed = $this->status->allowedTransitions();

        if ($this->channel === OrderChannel::Tienda && $this->status === OrderStatus::Entregado) {
            $allowed[] = OrderStatus::Cancelado;
        }

        return $allowed;
    }

    public function canTransitionTo(OrderStatus $to): bool
    {
        return in_array($to, $this->allowedTransitions(), true);
    }

    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class);
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function latestPayment(): HasOne
    {
        return $this->hasOne(Payment::class)->latestOfMany();
    }

    public function shipment(): HasOne
    {
        return $this->hasOne(Shipment::class);
    }
}
