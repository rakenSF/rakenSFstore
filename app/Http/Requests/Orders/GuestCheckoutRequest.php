<?php

namespace App\Http\Requests\Orders;

use App\Payments\PaymentGatewayManager;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Compra sin cuenta: productos, contacto, dirección de envío y datos del comprobante. */
class GuestCheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],

            'contact.name' => ['required', 'string', 'max:120'],
            'contact.email' => ['required', 'email', 'max:190'],
            'contact.phone' => ['required', 'string', 'regex:/^[0-9+\s-]{6,20}$/'],

            'address.recipient' => ['required', 'string', 'max:120'],
            'address.document_number' => ['required', 'string', 'regex:/^[0-9A-Za-z]{8,12}$/'],
            'address.street' => ['required', 'string', 'max:255'],
            'address.reference' => ['nullable', 'string', 'max:255'],
            'address.district' => ['required', 'string', 'max:100'],
            'address.province' => ['required', 'string', 'max:100'],
            'address.department' => ['required', 'string', Rule::in(config('store.departments'))],
            'address.phone' => ['required', 'string', 'regex:/^[0-9+\s-]{6,20}$/'],

            'coupon_code' => ['nullable', 'string', 'max:50'],
            'payment_method' => ['required', 'string', Rule::in(app(PaymentGatewayManager::class)->available())],
            'billing' => ['nullable', 'array'],
            'billing.type' => ['nullable', 'in:boleta,factura'],
            'billing.ruc' => ['required_if:billing.type,factura', 'nullable', 'digits:11'],
            'billing.name' => ['required_if:billing.type,factura', 'nullable', 'string', 'max:190'],
            'billing.address' => ['required_if:billing.type,factura', 'nullable', 'string', 'max:255'],
        ];
    }

    public function attributes(): array
    {
        return [
            'contact.name' => 'nombre',
            'contact.email' => 'correo',
            'contact.phone' => 'celular',
            'address.recipient' => 'nombre de quien recibe',
            'address.document_number' => 'DNI / CE',
            'address.street' => 'dirección',
            'address.district' => 'distrito',
            'address.province' => 'provincia',
            'address.department' => 'departamento',
            'address.phone' => 'celular de entrega',
        ];
    }

    public function messages(): array
    {
        return [
            'address.document_number.regex' => 'Ingresa un DNI de 8 dígitos o un carné de extranjería válido.',
            'payment_method.in' => 'El método de pago no está disponible.',
            'billing.ruc.required_if' => 'Ingresa el RUC para emitir factura.',
            'billing.ruc.digits' => 'El RUC debe tener 11 dígitos.',
            'billing.name.required_if' => 'Ingresa la razón social para emitir factura.',
            'billing.address.required_if' => 'Ingresa la dirección fiscal para emitir factura.',
        ];
    }
}
