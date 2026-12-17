<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Shipment */
class ShipmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'carrier' => $this->carrier,
            'tracking' => $this->tracking,
            'status' => $this->status->value,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
