<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ShipmentStatus;
use App\Enums\StockMovementType;
use App\Models\Order;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Payments\PaymentGatewayManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

/**
 * Único lugar donde cambia el estado de un pedido. Aplica las reglas de transición y sus
 * efectos: devolver stock al cancelar, reembolsar pagos y sincronizar el envío.
 */
class OrderStatusService
{
    public function __construct(
        private PaymentGatewayManager $gateways,
        private StockService $stock,
        private SaleDocumentService $documents,
    ) {}

    public function transition(Order $order, OrderStatus $to): Order
    {
        return DB::transaction(function () use ($order, $to) {
            /** @var Order $order */
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $from = $order->status;

            if (! $order->canTransitionTo($to)) {
                throw ValidationException::withMessages([
                    'status' => "No se puede cambiar un pedido de «{$from->value}» a «{$to->value}».",
                ]);
            }

            $payment = $order->payments()->latest('id')->lockForUpdate()->first();

            match ($to) {
                OrderStatus::Pagado => $this->markPaymentApproved($payment),
                OrderStatus::Cancelado => $this->cancel($order, $payment),
                OrderStatus::Reembolsado => $this->refund($payment),
                OrderStatus::Enviado => $order->shipment?->update(['status' => ShipmentStatus::EnTransito]),
                OrderStatus::Entregado => $order->shipment?->update(['status' => ShipmentStatus::Entregado]),
                default => null,
            };

            $order->status = $to;
            $order->save();

            // Al confirmarse el pago se emite el comprobante; al cancelar o reembolsar se anula.
            match ($to) {
                OrderStatus::Pagado => $this->documents->issueFor($order),
                OrderStatus::Cancelado, OrderStatus::Reembolsado => $this->documents->voidFor($order),
                default => null,
            };

            return $order;
        });
    }

    private function cancel(Order $order, ?Payment $payment): void
    {
        // El stock se descontó al crear el pedido: se devuelve al cancelarlo (queda en el kardex).
        $variants = ProductVariant::whereIn('id', $order->items->pluck('variant_id'))
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        foreach ($order->items as $item) {
            $this->stock->move($variants->get($item->variant_id), $item->quantity, StockMovementType::Devolucion, $order,
                $item->unit_cost !== null ? (float) $item->unit_cost : null, "Cancelación pedido #{$order->id}");
        }

        $this->refund($payment);
    }

    /** Si hubo un pago aprobado, pide el reembolso a la pasarela. */
    private function refund(?Payment $payment): void
    {
        if (! $payment || $payment->status !== PaymentStatus::Aprobado) {
            return;
        }

        try {
            $result = $this->gateways->gateway($payment->method)->refund($payment);
            $payment->status = $result->status;
        } catch (InvalidArgumentException) {
            // Método ya no habilitado: se registra el reembolso para gestionarlo manualmente.
            $payment->status = PaymentStatus::Reembolsado;
        }

        $payment->save();
    }

    /** Confirmación manual del admin (p. ej. transferencia o pago contra entrega). */
    private function markPaymentApproved(?Payment $payment): void
    {
        if ($payment && $payment->status !== PaymentStatus::Aprobado) {
            $payment->status = PaymentStatus::Aprobado;
            $payment->save();
        }
    }
}
