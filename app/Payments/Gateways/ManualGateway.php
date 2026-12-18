<?php

namespace App\Payments\Gateways;

use App\Enums\PaymentStatus;
use App\Models\Payment;
use App\Payments\GatewayResult;
use App\Payments\PaymentGateway;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Pagos que el cliente hace fuera de la web (Yape, Plin, transferencia).
 * El cliente informa el código de operación y el pago queda pendiente hasta que
 * un administrador lo verifica y marca el pedido como pagado.
 */
class ManualGateway implements PaymentGateway
{
    public function __construct(private string $method) {}

    public function name(): string
    {
        return $this->method;
    }

    public function charge(Payment $payment, array $data): GatewayResult
    {
        $reference = trim((string) ($data['reference'] ?? ''));

        if ($reference === '') {
            throw ValidationException::withMessages([
                'reference' => 'Ingresa el código de operación de tu pago.',
            ]);
        }

        return new GatewayResult(PaymentStatus::Pendiente, null, 'Pago registrado. Lo verificaremos en breve.', $reference);
    }

    public function refund(Payment $payment): GatewayResult
    {
        // La devolución se hace manualmente (Yape/Plin/transferencia); aquí solo se registra.
        return new GatewayResult(PaymentStatus::Reembolsado, $payment->transaction_id, 'Reembolso manual registrado.');
    }

    public function parseWebhook(Request $request): ?GatewayResult
    {
        return null;
    }
}
