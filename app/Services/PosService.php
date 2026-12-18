<?php

namespace App\Services;

use App\Enums\OrderChannel;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockMovementType;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Ventas en tienda física (módulo vendedor). La venta se cobra y entrega en el acto:
 * descuenta stock, registra el pago y emite la boleta o factura.
 */
class PosService
{
    public function __construct(
        private StockService $stock,
        private SaleDocumentService $documents,
    ) {}

    /**
     * @param  array{items: list<array{variant_id: int, quantity: int}>, payment_method: string, received_amount?: ?float, reference?: ?string, document_type: string, customer?: array{doc_type?: ?string, doc_number?: ?string, name?: ?string, address?: ?string}}  $data
     */
    public function sell(User $seller, array $data): Order
    {
        return DB::transaction(function () use ($seller, $data) {
            $quantities = collect($data['items'])
                ->groupBy('variant_id')
                ->map(fn ($rows) => (int) $rows->sum('quantity'));

            $variants = ProductVariant::with('product')
                ->whereIn('id', $quantities->keys())
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $errors = [];
            $totalCents = 0;

            foreach ($quantities as $variantId => $quantity) {
                $variant = $variants->get($variantId);

                if (! $variant || ! $variant->product->active) {
                    $errors[] = 'Un producto de la venta ya no está disponible.';

                    continue;
                }

                if ($variant->stock < $quantity) {
                    $errors[] = "Stock insuficiente para «{$variant->product->name}»: quedan {$variant->stock}.";

                    continue;
                }

                $totalCents += (int) round($variant->price * 100) * $quantity;
            }

            if ($errors) {
                throw ValidationException::withMessages(['items' => $errors]);
            }

            $total = $totalCents / 100;
            $received = isset($data['received_amount']) ? (float) $data['received_amount'] : null;

            if ($data['payment_method'] === 'efectivo' && ($received === null || $received < $total)) {
                throw ValidationException::withMessages([
                    'received_amount' => 'El efectivo recibido debe cubrir el total de S/ '.number_format($total, 2).'.',
                ]);
            }

            $customer = $data['customer'] ?? [];

            $order = Order::create([
                'channel' => OrderChannel::Tienda,
                'user_id' => null,
                'seller_id' => $seller->id,
                'shipping_address' => null,
                'billing' => [
                    'type' => $data['document_type'],
                    'doc_type' => $customer['doc_type'] ?? null,
                    'doc_number' => $customer['doc_number'] ?? null,
                    'name' => $customer['name'] ?? null,
                    'address' => $customer['address'] ?? null,
                ],
                'subtotal' => $total,
                'discount' => 0,
                'shipping_cost' => 0,
                'total' => $total,
                'status' => OrderStatus::Entregado,
            ]);

            foreach ($quantities as $variantId => $quantity) {
                $variant = $variants->get($variantId);

                $order->items()->create([
                    'variant_id' => $variant->id,
                    'product_name' => trim($variant->product->name.' '.($variant->name ? "({$variant->name})" : '')),
                    'sku' => $variant->sku,
                    'quantity' => $quantity,
                    'unit_price' => $variant->price,
                    'unit_cost' => $variant->cost,
                ]);

                $this->stock->move($variant, -$quantity, StockMovementType::VentaTienda, $order, null, "Venta en tienda #{$order->id}");
            }

            $order->payments()->create([
                'method' => $data['payment_method'],
                'status' => PaymentStatus::Aprobado,
                'amount' => $total,
                'received_amount' => $data['payment_method'] === 'efectivo' ? $received : null,
                'reference' => $data['reference'] ?? null,
            ]);

            $this->documents->issueFor($order);

            return $order;
        });
    }
}
