<?php

namespace App\Http\Requests\Orders;

use App\Payments\PaymentGatewayManager;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // La dirección debe pertenecer al usuario autenticado.
            'address_id' => [
                'required', 'integer',
                Rule::exists('addresses', 'id')->where('user_id', $this->user()->id),
            ],
            'coupon_code' => ['nullable', 'string', 'max:50'],
            'payment_method' => [
                'required', 'string',
                Rule::in(app(PaymentGatewayManager::class)->available()),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'address_id.exists' => 'La dirección seleccionada no es válida.',
            'payment_method.in' => 'El método de pago no está disponible.',
        ];
    }
}
