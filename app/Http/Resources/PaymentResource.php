<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Payment */
class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'method' => $this->method,
            'status' => $this->status->value,
            'amount' => (float) $this->amount,
            'transaction_id' => $this->transaction_id,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
