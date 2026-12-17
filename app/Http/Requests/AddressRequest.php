<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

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
            'street' => [$required, 'string', 'max:255'],
            'city' => [$required, 'string', 'max:100'],
            'department' => [$required, 'string', 'max:100'],
            'phone' => [$required, 'string', 'regex:/^[0-9+\s-]{6,20}$/'],
        ];
    }
}
