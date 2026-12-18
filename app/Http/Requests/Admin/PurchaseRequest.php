<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PurchaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'supplier_id' => ['required', 'integer', 'exists:suppliers,id'],
            'document_type' => ['required', 'in:factura,boleta,otro'],
            'series' => ['required', 'string', 'max:10', 'regex:/^[A-Za-z0-9]+$/'],
            'number' => [
                'required', 'string', 'max:20', 'regex:/^[0-9A-Za-z-]+$/',
                // El mismo comprobante del mismo proveedor no se registra dos veces.
                Rule::unique('purchases', 'number')->where(fn ($q) => $q
                    ->where('supplier_id', $this->input('supplier_id'))
                    ->where('document_type', $this->input('document_type'))
                    ->where('series', strtoupper((string) $this->input('series')))),
            ],
            'issue_date' => ['required', 'date', 'before_or_equal:today'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1', 'max:200'],
            'items.*.variant_id' => ['required', 'integer', 'distinct', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
            'items.*.unit_cost' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'items.*.discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            // IGV 18 % o exonerado/inafecto (0 %).
            'items.*.tax_rate' => ['required', 'numeric', 'in:0,18'],
        ];
    }

    public function messages(): array
    {
        return [
            'number.unique' => 'Esta factura de este proveedor ya fue registrada.',
            'items.required' => 'Agrega al menos un producto a la compra.',
            'items.*.variant_id.distinct' => 'Un producto está repetido en la compra.',
        ];
    }
}
