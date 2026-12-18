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
            // Comprobante: boleta (por defecto) o factura con RUC.
            'billing' => ['nullable', 'array'],
            'billing.type' => ['nullable', 'in:boleta,factura'],
            'billing.ruc' => ['required_if:billing.type,factura', 'nullable', 'digits:11'],
            'billing.name' => ['required_if:billing.type,factura', 'nullable', 'string', 'max:190'],
            'billing.address' => ['required_if:billing.type,factura', 'nullable', 'string', 'max:255'],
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
            'billing.ruc.required_if' => 'Ingresa el RUC para emitir factura.',
            'billing.ruc.digits' => 'El RUC debe tener 11 dígitos.',
            'billing.name.required_if' => 'Ingresa la razón social para emitir factura.',
            'billing.address.required_if' => 'Ingresa la dirección fiscal para emitir factura.',
        ];
    }
}
