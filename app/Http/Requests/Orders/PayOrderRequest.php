<?php

namespace App\Http\Requests\Orders;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Nunca se reciben datos de tarjeta: con una pasarela real (Culqi/MercadoPago) el frontend
 * tokeniza la tarjeta con el SDK de la pasarela y aquí solo llega el token.
 */
class PayOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'token' => ['nullable', 'string', 'max:255'],
            // Pagos manuales (Yape, Plin, transferencia): código de operación.
            'reference' => ['nullable', 'string', 'max:100', 'regex:/^[A-Za-z0-9\-\s]+$/'],
            // Solo para la pasarela simulada: permite probar el flujo de pago rechazado.
            'simulate' => ['nullable', 'in:aprobado,rechazado'],
        ];
    }
}
