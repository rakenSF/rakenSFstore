<?php

namespace App\Payments\Gateways;

use App\Enums\PaymentStatus;
use App\Models\Payment;
use App\Payments\GatewayResult;
use App\Payments\PaymentGateway;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Pasarela de pruebas: aprueba al instante salvo que se envíe simulate=rechazado.
 * Su webhook usa la misma verificación HMAC que tendría una pasarela real.
 */
class SimulatedGateway implements PaymentGateway
{
    public function name(): string
    {
        return 'simulado';
    }

    public function charge(Payment $payment, array $data): GatewayResult
    {
        $txId = 'SIM-'.Str::upper(Str::random(16));

        if (($data['simulate'] ?? 'aprobado') === 'rechazado') {
            return new GatewayResult(PaymentStatus::Rechazado, $txId, 'Pago rechazado (simulado).');
        }

        return new GatewayResult(PaymentStatus::Aprobado, $txId, 'Pago aprobado (simulado).');
    }

    public function refund(Payment $payment): GatewayResult
    {
        return new GatewayResult(PaymentStatus::Reembolsado, $payment->transaction_id, 'Reembolso simulado.');
    }

    /**
     * Espera el cuerpo JSON {"transaction_id": "...", "status": "aprobado|rechazado|reembolsado"}
     * y la cabecera X-Signature = HMAC-SHA256(cuerpo crudo, PAYMENT_WEBHOOK_SECRET).
     */
    public function parseWebhook(Request $request): ?GatewayResult
    {
        $secret = (string) config('services.payments.webhook_secret');
        $signature = (string) $request->header('X-Signature');

        if ($secret === '' || $signature === '') {
            return null;
        }

        $expected = hash_hmac('sha256', $request->getContent(), $secret);
        if (! hash_equals($expected, $signature)) {
            return null;
        }

        $status = PaymentStatus::tryFrom((string) $request->input('status'));
        $txId = $request->input('transaction_id');

        if (! $status || ! is_string($txId) || $txId === '') {
            return null;
        }

        return new GatewayResult($status, $txId);
    }
}
