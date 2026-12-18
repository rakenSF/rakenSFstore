<?php

namespace App\Http\Requests\Admin;

use App\Enums\OrderStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Filtros comunes de los listados del panel admin. */
class AdminListRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(OrderStatus::class)],
            'category_id' => ['nullable', 'integer'],
            'active' => ['nullable', 'boolean'],
            'approved' => ['nullable', 'boolean'],
            'low_stock' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'variant_id' => ['nullable', 'integer'],
            'supplier_id' => ['nullable', 'integer'],
            'type' => ['nullable', 'string', 'max:30'],
            'channel' => ['nullable', 'in:web,tienda'],
            'role' => ['nullable', 'in:cliente,vendedor,super_admin'],
            'seller_id' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function perPage(int $default = 20): int
    {
        return (int) $this->validated('per_page', $default);
    }
}
