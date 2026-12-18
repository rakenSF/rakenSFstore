<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        // El rol super_admin no se asigna por la API: solo con AdminSeeder.
        return [
            'role' => ['required', 'in:cliente,vendedor'],
        ];
    }
}
