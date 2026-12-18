<?php

namespace App\Http\Requests\Admin;

use App\Models\Category;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var Category|null $category */
        $category = $this->route('category');

        return [
            'name' => [$category ? 'sometimes' : 'required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:190', 'alpha_dash', Rule::unique('categories', 'slug')->ignore($category?->id)],
            'parent_id' => [
                'nullable', 'integer', 'exists:categories,id',
                // Evita ciclos: una categoría no puede colgar de sí misma ni de una descendiente.
                function (string $attribute, mixed $value, Closure $fail) use ($category) {
                    if ($category && $value && in_array((int) $value, $category->descendantIds(), true)) {
                        $fail('La categoría padre no puede ser la misma categoría ni una de sus subcategorías.');
                    }
                },
            ],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('slug')) {
            $this->merge(['slug' => Str::slug((string) $this->input('slug'))]);
        }
    }
}
