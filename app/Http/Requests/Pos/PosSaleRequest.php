<?php

namespace App\Http\Requests\Pos;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PosSaleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
            'payment_method' => ['required', Rule::in(array_keys(config('store.pos_payment_methods')))],
            'received_amount' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'reference' => ['nullable', 'string', 'max:100'],
            'document_type' => ['required', 'in:boleta,factura'],
            'customer' => ['nullable', 'array'],
            'customer.doc_type' => ['nullable', 'in:DNI,RUC,CE'],
            'customer.doc_number' => ['nullable', 'string', 'max:15', 'regex:/^[0-9A-Za-z]+$/'],
            'customer.name' => ['nullable', 'string', 'max:190'],
            'customer.address' => ['nullable', 'string', 'max:255'],
        ];
    }

    /** La factura exige RUC (11 dígitos), razón social y dirección fiscal. */
    public function after(): array
    {
        return [
            function ($validator) {
                if ($this->input('document_type') !== 'factura') {
                    return;
                }
                if (! preg_match('/^\d{11}$/', (string) $this->input('customer.doc_number'))) {
                    $validator->errors()->add('customer.doc_number', 'Para factura ingresa un RUC de 11 dígitos.');
                }
                if (blank($this->input('customer.name'))) {
                    $validator->errors()->add('customer.name', 'Para factura ingresa la razón social.');
                }
                if (blank($this->input('customer.address'))) {
                    $validator->errors()->add('customer.address', 'Para factura ingresa la dirección fiscal.');
                }
            },
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->input('document_type') === 'factura') {
            $this->merge(['customer' => [...(array) $this->input('customer', []), 'doc_type' => 'RUC']]);
        }
    }
}
