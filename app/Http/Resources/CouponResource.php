<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Coupon */
class CouponResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'type' => $this->type,
            'discount' => (float) $this->discount,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'valid' => $this->isValid(),
            'orders_count' => $this->whenCounted('orders'),
        ];
    }
}
