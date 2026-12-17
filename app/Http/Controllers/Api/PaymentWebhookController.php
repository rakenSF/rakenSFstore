<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Payments\PaymentGatewayManager;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;

/** Endpoint público para notificaciones de la pasarela. La autenticidad se verifica por firma. */
class PaymentWebhookController extends Controller
{
    public function __invoke(Request $request, string $provider, PaymentGatewayManager $gateways, PaymentService $payments): JsonResponse
    {
        try {
            $gateway = $gateways->gateway($provider);
        } catch (InvalidArgumentException) {
            return response()->json(['message' => 'Pasarela desconocida.'], 404);
        }

        $result = $gateway->parseWebhook($request);

        if (! $result) {
            return response()->json(['message' => 'Firma inválida.'], 401);
        }

        if (! $payments->handleWebhook($provider, $result)) {
            return response()->json(['message' => 'Pago no encontrado.'], 404);
        }

        return response()->json(['received' => true]);
    }
}
