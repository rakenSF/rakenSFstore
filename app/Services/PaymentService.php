<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\Payment;
use App\Payments\GatewayResult;
use App\Payments\PaymentGatewayManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    public function __construct(
        private PaymentGatewayManager $gateways,
        private OrderStatusService $orders,
    ) {}

    /** Cobra el pago pendiente (o reintenta uno rechazado) de un pedido. */
    public function pay(Order $order, array $data): Payment
    {
        return DB::transaction(function () use ($order, $data) {
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($order->status !== OrderStatus::Pendiente) {
                throw ValidationException::withMessages(['order' => 'Este pedido no está pendiente de pago.']);
            }

            /** @var Payment $payment */
            $payment = $order->payments()->latest('id')->lockForUpdate()->firstOrFail();

            if (! in_array($payment->status, [PaymentStatus::Pendiente, PaymentStatus::Rechazado], true)) {
                throw ValidationException::withMessages(['order' => 'El pago de este pedido ya fue procesado.']);
            }

            // Con una pasarela real esto es una llamada HTTP; el bloqueo evita cobros duplicados
            // si el cliente pulsa "Pagar" dos veces.
            $result = $this->gateways->gateway($payment->method)->charge($payment, $data);
            $this->apply($payment, $result);

            return $payment->refresh();
        });
    }

    /** Procesa una notificación de la pasarela. Devuelve false si no se encontró el pago. */
    public function handleWebhook(string $method, GatewayResult $result): bool
    {
        return DB::transaction(function () use ($method, $result) {
            $payment = Payment::where('method', $method)
                ->where('transaction_id', $result->transactionId)
                ->lockForUpdate()
                ->first();

            if (! $payment) {
                return false;
            }

            $this->apply($payment, $result);

            return true;
        });
    }

    /** Aplica el resultado de la pasarela. Idempotente: repetir el mismo evento no hace nada. */
    private function apply(Payment $payment, GatewayResult $result): void
    {
        if ($payment->status === $result->status) {
            return;
        }

        $payment->status = $result->status;
        $payment->transaction_id = $result->transactionId ?? $payment->transaction_id;
        $payment->save();

        $order = $payment->order;

        if ($result->status === PaymentStatus::Aprobado) {
            if ($order->status === OrderStatus::Pendiente) {
                $this->orders->transition($order, OrderStatus::Pagado);
            } elseif ($order->status === OrderStatus::Cancelado) {
                Log::warning('Pago aprobado para un pedido cancelado; requiere reembolso manual.', [
                    'order_id' => $order->id, 'payment_id' => $payment->id,
                ]);
            }
        }

        if ($result->status === PaymentStatus::Reembolsado && $order->status->canTransitionTo(OrderStatus::Reembolsado)) {
            $this->orders->transition($order, OrderStatus::Reembolsado);
        }
    }
}
