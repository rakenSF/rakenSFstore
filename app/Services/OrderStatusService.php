<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ShipmentStatus;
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
    public function __construct(private PaymentGatewayManager $gateways) {}

    public function transition(Order $order, OrderStatus $to): Order
    {
        return DB::transaction(function () use ($order, $to) {
            /** @var Order $order */
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $from = $order->status;

            if (! $from->canTransitionTo($to)) {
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

            return $order;
        });
    }

    private function cancel(Order $order, ?Payment $payment): void
    {
        // El stock se descontó al crear el pedido: se devuelve al cancelarlo.
        foreach ($order->items as $item) {
            ProductVariant::whereKey($item->variant_id)->increment('stock', $item->quantity);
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
