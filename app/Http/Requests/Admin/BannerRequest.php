<?php

namespace App\Http\Requests\Admin;

use App\Models\Banner;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Alta y edición de banners. La imagen llega ya recortada por el panel al tamaño exacto
 * de su ubicación; aquí solo se comprueba que lo cumpla (no hace falta procesarla en el servidor).
 */
class BannerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var Banner|null $banner */
        $banner = $this->route('banner');
        $creating = $banner === null;
        $placement = (string) ($this->input('placement') ?? $banner?->placement);
        $size = config("store.banners.{$placement}");

        $imageRules = ['file', 'mimes:jpg,jpeg,png,webp', 'max:4096'];

        return [
            'placement' => [$creating ? 'required' : 'sometimes', Rule::in(array_keys(config('store.banners')))],
            'title' => [$creating ? 'required' : 'sometimes', 'string', 'max:120'],
            'link' => ['nullable', 'string', 'max:255', 'regex:/^(\/|https?:\/\/)/'],
            'active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'image' => [
                $creating ? 'required' : 'sometimes',
                ...$imageRules,
                ...($size ? ["dimensions:width={$size['width']},height={$size['height']}"] : []),
            ],
            'image_mobile' => [
                'nullable',
                ...$imageRules,
                ...($size ? ['dimensions:width='.intdiv($size['width'], 2).',height='.(int) round($size['height'] / 2)] : []),
            ],
        ];
    }

    public function messages(): array
    {
        $size = config('store.banners.'.($this->input('placement') ?? $this->route('banner')?->placement));

        return [
            'image.dimensions' => $size
                ? "La imagen debe medir exactamente {$size['width']} × {$size['height']} px. Usa el recortador del panel."
                : 'La imagen no tiene el tamaño correcto.',
            'image.max' => 'La imagen no debe pesar más de 4 MB.',
            'link.regex' => 'El enlace debe empezar con / (página de la tienda) o con http.',
        ];
    }
}
