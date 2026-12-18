<?php

namespace App\Http\Resources;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Payment */
class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'method' => $this->method,
            'method_label' => config("store.payment_methods.{$this->method}.label")
                ?? config("store.pos_payment_methods.{$this->method}", $this->method),
            'type' => config("store.payment_methods.{$this->method}.type", 'card'),
            'reference' => $this->reference,
            'status' => $this->status->value,
            'amount' => (float) $this->amount,
            'received_amount' => $this->received_amount !== null ? (float) $this->received_amount : null,
            'change' => $this->received_amount !== null ? round((float) $this->received_amount - (float) $this->amount, 2) : null,
            'transaction_id' => $this->transaction_id,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
