<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ShipmentStatus;
use App\Models\Address;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CheckoutService
{
    /**
     * Convierte el carrito en un pedido dentro de una transacción.
     * Las variantes se bloquean (SELECT ... FOR UPDATE) para que dos compras simultáneas
     * no vendan el mismo stock.
     */
    public function checkout(User $user, Address $address, ?string $couponCode, string $paymentMethod): Order
    {
        return DB::transaction(function () use ($user, $address, $couponCode, $paymentMethod) {
            $cart = $user->cart()->with('items')->first();

            if (! $cart || $cart->items->isEmpty()) {
                throw ValidationException::withMessages(['cart' => 'Tu carrito está vacío.']);
            }

            // Bloqueo en orden de ID para evitar deadlocks entre compras concurrentes.
            $variants = ProductVariant::with('product')
                ->whereIn('id', $cart->items->pluck('variant_id'))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $errors = [];
            $subtotalCents = 0;

            foreach ($cart->items as $item) {
                $variant = $variants->get($item->variant_id);

                if (! $variant || ! $variant->product->active) {
                    $errors[] = 'Un producto de tu carrito ya no está disponible.';
                    continue;
                }

                if ($variant->stock < $item->quantity) {
                    $errors[] = "Stock insuficiente para «{$variant->product->name}» ({$variant->name}): quedan {$variant->stock}.";
                    continue;
                }

                $subtotalCents += (int) round($variant->price * 100) * $item->quantity;
            }

            if ($errors) {
                throw ValidationException::withMessages(['items' => $errors]);
            }

            $coupon = null;
            $discount = 0.0;
            $subtotal = $subtotalCents / 100;

            if ($couponCode) {
                $coupon = Coupon::where('code', strtoupper(trim($couponCode)))->first();

                if (! $coupon || ! $coupon->isValid()) {
                    throw ValidationException::withMessages(['coupon_code' => 'El cupón no existe o ha expirado.']);
                }

                $discount = $coupon->discountFor($subtotal);
            }

            $total = round($subtotal - $discount, 2);

            $order = Order::create([
                'user_id' => $user->id,
                'address_id' => $address->id,
                'coupon_id' => $coupon?->id,
                'shipping_address' => $address->toSnapshot(),
                'subtotal' => $subtotal,
                'discount' => $discount,
                'total' => $total,
                'status' => OrderStatus::Pendiente,
            ]);

            foreach ($cart->items as $item) {
                $variant = $variants->get($item->variant_id);

                $order->items()->create([
                    'variant_id' => $variant->id,
                    'product_name' => trim($variant->product->name.' '.($variant->name ? "({$variant->name})" : '')),
                    'sku' => $variant->sku,
                    'quantity' => $item->quantity,
                    'unit_price' => $variant->price, // precio congelado al momento de la compra
                ]);

                $variant->decrement('stock', $item->quantity);
            }

            $order->payments()->create([
                'method' => $paymentMethod,
                'status' => PaymentStatus::Pendiente,
                'amount' => $total,
            ]);

            $order->shipment()->create(['status' => ShipmentStatus::Pendiente]);

            $cart->items()->delete();

            return $order;
        });
    }
}
