<?php

namespace App\Http\Resources;

use App\Models\Address;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Address */
class AddressResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'recipient' => $this->recipient,
            'document_number' => $this->document_number,
            'street' => $this->street,
            'reference' => $this->reference,
            'district' => $this->district,
            'province' => $this->province,
            'department' => $this->department,
            'phone' => $this->phone,
        ];
    }
}
