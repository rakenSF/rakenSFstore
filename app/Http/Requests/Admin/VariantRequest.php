<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $variant = $this->route('variant');
        $required = $variant ? 'sometimes' : 'required';

        return [
            'name' => ['nullable', 'string', 'max:100'],
            'sku' => [$required, 'string', 'max:64', Rule::unique('product_variants', 'sku')->ignore($variant?->id)],
            'price' => [$required, 'numeric', 'min:0', 'max:9999999'],
            'compare_price' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'cost' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'stock' => [$required, 'integer', 'min:0', 'max:1000000'],
            'weight' => ['nullable', 'numeric', 'min:0', 'max:99999'],
        ];
    }
}
