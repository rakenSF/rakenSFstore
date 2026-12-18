<?php

namespace App\Http\Requests\Orders;

use App\Payments\PaymentGatewayManager;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Cambiar el medio de pago de un pedido que aún no se ha pagado. */
class ChangePaymentMethodRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'payment_method' => ['required', 'string', Rule::in(app(PaymentGatewayManager::class)->available())],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'payment_method.required' => 'Elige un método de pago.',
            'payment_method.in' => 'El método de pago no está disponible.',
        ];
    }
}
