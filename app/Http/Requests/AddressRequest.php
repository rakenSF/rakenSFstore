<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AddressRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $required = $this->isMethod('PATCH') ? 'sometimes' : 'required';

        return [
            'recipient' => [$required, 'string', 'max:120'],
            // DNI (8 dígitos) o carné de extranjería (hasta 12 caracteres).
            'document_number' => [$required, 'string', 'regex:/^[0-9A-Za-z]{8,12}$/'],
            'street' => [$required, 'string', 'max:255'],
            'reference' => ['nullable', 'string', 'max:255'],
            'district' => [$required, 'string', 'max:100'],
            'province' => [$required, 'string', 'max:100'],
            'department' => [$required, 'string', Rule::in(config('store.departments'))],
            'phone' => [$required, 'string', 'regex:/^[0-9+\s-]{6,20}$/'],
        ];
    }

    public function messages(): array
    {
        return [
            'document_number.regex' => 'Ingresa un DNI de 8 dígitos o un carné de extranjería válido.',
            'department.in' => 'Selecciona un departamento válido.',
        ];
    }
}
