<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ProductIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:190'], // slug
            'brand' => ['nullable', 'integer'],
            'brands' => ['nullable', 'array', 'max:30'],
            'brands.*' => ['integer'],
            // specs[Resolución][]=2K&specs[Tipo de cámara][]=Interior
            'specs' => ['nullable', 'array', 'max:10'],
            'specs.*' => ['array', 'max:20'],
            'specs.*.*' => ['string', 'max:120'],
            'min_price' => ['nullable', 'numeric', 'min:0'],
            'max_price' => ['nullable', 'numeric', 'min:0', 'gte:min_price'],
            'in_stock' => ['nullable', 'boolean'],
            'on_sale' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'in:newest,price_asc,price_desc,name,best_selling'],
            'per_page' => ['nullable', 'integer', 'between:1,48'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
