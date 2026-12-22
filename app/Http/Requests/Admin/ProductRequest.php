<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // el middleware 'admin' ya protege la ruta
    }

    public function rules(): array
    {
        $product = $this->route('product');
        $creating = $product === null;
        $required = $creating ? 'required' : 'sometimes';

        return [
            'category_id' => [$required, 'integer', 'exists:categories,id'],
            'brand_id' => ['nullable', 'integer', 'exists:brands,id'],
            'name' => [$required, 'string', 'max:190'],
            'slug' => ['nullable', 'string', 'max:190', 'alpha_dash', Rule::unique('products', 'slug')->ignore($product?->id)],
            'description' => ['nullable', 'string', 'max:5000'],
            'active' => ['sometimes', 'boolean'],
            'highlights' => ['sometimes', 'array', 'max:8'],
            'highlights.*' => ['string', 'max:120'],
            // Reemplaza todas las especificaciones del producto.
            'specs' => ['sometimes', 'array', 'max:30'],
            'specs.*.name' => ['required', 'string', 'max:60'],
            'specs.*.value' => ['required', 'string', 'max:120'],

            // Solo al crear: variantes iniciales opcionales.
            'variants' => [$creating ? 'sometimes' : 'prohibited', 'array', 'max:50'],
            'variants.*.name' => ['nullable', 'string', 'max:100'],
            'variants.*.sku' => ['required', 'string', 'max:64', 'distinct', 'unique:product_variants,sku'],
            'variants.*.price' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'variants.*.compare_price' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'variants.*.cost' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'variants.*.stock' => ['required', 'integer', 'min:0', 'max:1000000'],
            'variants.*.weight' => ['nullable', 'numeric', 'min:0', 'max:99999'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('slug')) {
            $this->merge(['slug' => Str::slug((string) $this->input('slug'))]);
        }
    }
}
