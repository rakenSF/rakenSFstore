<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/** Imagen de la tarjeta de categoría: llega recortada por el panel al tamaño exacto. */
class CategoryImageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $size = config('store.category_image');

        return [
            'image' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048', "dimensions:width={$size['width']},height={$size['height']}"],
        ];
    }

    public function messages(): array
    {
        $size = config('store.category_image');

        return [
            'image.dimensions' => "La imagen debe medir exactamente {$size['width']} × {$size['height']} px. Usa el recortador del panel.",
        ];
    }
}
