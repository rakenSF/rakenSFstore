<?php

namespace App\Services;

use App\Enums\OrderChannel;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\SaleDocumentType;
use App\Enums\ShipmentStatus;
use App\Enums\StockMovementType;
use App\Models\Address;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CheckoutService
{
    public function __construct(
        private ShippingCalculator $shipping,
        private StockService $stock,
    ) {}

    /**
     * Cliente con cuenta: convierte su carrito en un pedido y lo vacía.
     *
     * @param  array{type?: string, ruc?: ?string, name?: ?string, address?: ?string}|null  $billing  Datos para factura (opcional; por defecto, boleta).
     */
    public function checkout(User $user, Address $address, ?string $couponCode, string $paymentMethod, ?array $billing = null): Order
    {
        return DB::transaction(function () use ($user, $address, $couponCode, $paymentMethod, $billing) {
            $cart = $user->cart()->with('items')->first();

            if (! $cart || $cart->items->isEmpty()) {
                throw ValidationException::withMessages(['cart' => 'Tu carrito está vacío.']);
            }

            $order = $this->placeOrder(
                $cart->items->mapWithKeys(fn ($item) => [$item->variant_id => $item->quantity])->all(),
                $address->toSnapshot(),
                $couponCode,
                $paymentMethod,
                $billing,
                ['user_id' => $user->id, 'address_id' => $address->id],
            );

            $cart->items()->delete();

            return $order;
        });
    }

    /**
     * Compra como invitado (sin cuenta). Devuelve el pedido y el código de acceso en claro,
     * que solo recibe el comprador para ver y pagar su pedido.
     *
     * @param  list<array{variant_id: int, quantity: int}>  $items
     * @param  array{name: string, email: string, phone: string}  $contact
     * @param  array<string, ?string>  $address  Mismos campos que una dirección guardada.
     * @param  array{type?: string, ruc?: ?string, name?: ?string, address?: ?string}|null  $billing
     * @return array{0: Order, 1: string}
     */
    public function guestCheckout(array $items, array $contact, array $address, ?string $couponCode, string $paymentMethod, ?array $billing = null): array
    {
        $token = Str::random(40);

        $quantities = [];
        foreach ($items as $item) {
            $quantities[$item['variant_id']] = ($quantities[$item['variant_id']] ?? 0) + (int) $item['quantity'];
        }

        $order = DB::transaction(fn () => $this->placeOrder(
            $quantities,
            collect($address)->only(['recipient', 'document_number', 'street', 'reference', 'district', 'province', 'department', 'phone'])->all(),
            $couponCode,
            $paymentMethod,
            $billing,
            [
                'customer_name' => $contact['name'],
                'customer_email' => mb_strtolower($contact['email']),
                'customer_phone' => $contact['phone'],
                'guest_token_hash' => hash('sha256', $token),
            ],
        ));

        return [$order, $token];
    }

    /**
     * Núcleo común: bloquea las variantes (SELECT ... FOR UPDATE, en orden de ID para evitar
     * deadlocks), valida stock, aplica cupón y envío, crea el pedido y descuenta el stock.
     * Debe llamarse dentro de una transacción.
     *
     * @param  array<int, int>  $quantities  variant_id => cantidad
     * @param  array<string, ?string>  $addressSnapshot
     * @param  array<string, mixed>  $owner  user_id/address_id o datos de contacto del invitado
     */
    private function placeOrder(array $quantities, array $addressSnapshot, ?string $couponCode, string $paymentMethod, ?array $billing, array $owner): Order
    {
        $variants = ProductVariant::with('product')
            ->whereIn('id', array_keys($quantities))
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $errors = [];
        $subtotalCents = 0;

        foreach ($quantities as $variantId => $quantity) {
            $variant = $variants->get($variantId);

            if (! $variant || ! $variant->product->active) {
                $errors[] = 'Un producto de tu carrito ya no está disponible.';

                continue;
            }

            if ($variant->stock < $quantity) {
                $errors[] = "Stock insuficiente para «{$variant->product->name}»".($variant->name ? " ({$variant->name})" : '').": quedan {$variant->stock}.";

                continue;
            }

            $subtotalCents += (int) round($variant->price * 100) * $quantity;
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

        $shippingCost = $this->shipping->costFor((string) ($addressSnapshot['department'] ?? ''));
        $total = round($subtotal - $discount + $shippingCost, 2);

        $order = Order::create([
            'channel' => OrderChannel::Web,
            ...$owner,
            'billing' => $this->billingData($billing, $addressSnapshot),
            'coupon_id' => $coupon?->id,
            'shipping_address' => $addressSnapshot,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'shipping_cost' => $shippingCost,
            'total' => $total,
            'status' => OrderStatus::Pendiente,
        ]);

        foreach ($quantities as $variantId => $quantity) {
            $variant = $variants->get($variantId);

            $order->items()->create([
                'variant_id' => $variant->id,
                'product_name' => trim($variant->product->name.' '.($variant->name ? "({$variant->name})" : '')),
                'sku' => $variant->sku,
                'quantity' => $quantity,
                'unit_price' => $variant->price, // precio congelado al momento de la compra
                'unit_cost' => $variant->cost,
            ]);

            $this->stock->move($variant, -$quantity, StockMovementType::VentaWeb, $order, null, "Pedido web #{$order->id}");
        }

        $order->payments()->create([
            'method' => $paymentMethod,
            'status' => PaymentStatus::Pendiente,
            'amount' => $total,
        ]);

        $order->shipment()->create(['status' => ShipmentStatus::Pendiente]);

        return $order;
    }

    /**
     * Factura si el cliente dio su RUC; si no, boleta con el DNI de la dirección de envío.
     *
     * @param  array{type?: string, ruc?: ?string, name?: ?string, address?: ?string}|null  $billing
     * @param  array<string, ?string>  $address
     * @return array{type: string, doc_type: ?string, doc_number: ?string, name: ?string, address: ?string}
     */
    private function billingData(?array $billing, array $address): array
    {
        if (($billing['type'] ?? null) === SaleDocumentType::Factura->value) {
            return [
                'type' => SaleDocumentType::Factura->value,
                'doc_type' => 'RUC',
                'doc_number' => $billing['ruc'] ?? null,
                'name' => $billing['name'] ?? null,
                'address' => $billing['address'] ?? null,
            ];
        }

        $document = $address['document_number'] ?? null;

        return [
            'type' => SaleDocumentType::Boleta->value,
            'doc_type' => $document ? (strlen($document) === 8 ? 'DNI' : 'CE') : null,
            'doc_number' => $document,
            'name' => $address['recipient'] ?? null,
            'address' => null,
        ];
    }
}
