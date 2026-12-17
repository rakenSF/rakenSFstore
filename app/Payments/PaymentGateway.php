<?php

namespace App\Payments;

use App\Models\Payment;
use Illuminate\Http\Request;

/**
 * Contrato que implementa cada pasarela (simulado, Culqi, MercadoPago...).
 *
 * Para agregar una real:
 *  1. Crear App\Payments\Gateways\CulqiGateway implementando esta interfaz
 *     (charge() usa el token generado por Culqi.js en el navegador; nunca datos de tarjeta).
 *  2. Registrarla en PaymentGatewayManager::GATEWAYS y agregarla a PAYMENT_METHODS en .env.
 *  3. Configurar en la pasarela la URL del webhook: POST {APP_URL}/api/webhooks/payments/culqi
 */
interface PaymentGateway
{
    public function name(): string;

    /** Cobra el pago. $data trae el token de la pasarela (no datos de tarjeta). */
    public function charge(Payment $payment, array $data): GatewayResult;

    /** Solicita el reembolso de un pago aprobado. */
    public function refund(Payment $payment): GatewayResult;

    /**
     * Verifica la firma del webhook y normaliza el evento.
     * Devuelve null si la firma no es válida.
     */
    public function parseWebhook(Request $request): ?GatewayResult;
}
