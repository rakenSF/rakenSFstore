<?php

namespace App\Http\Resources;

use App\Models\SaleDocument;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin SaleDocument */
class SaleDocumentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'code' => $this->code(),
            'series' => $this->series,
            'number' => $this->number,
            'customer_doc_type' => $this->customer_doc_type,
            'customer_doc_number' => $this->customer_doc_number,
            'customer_name' => $this->customer_name,
            'customer_address' => $this->customer_address,
            'issued_at' => $this->issued_at?->toIso8601String(),
            'subtotal' => (float) $this->subtotal,
            'igv' => (float) $this->igv,
            'total' => (float) $this->total,
            'status' => $this->status,
            'sunat_status' => $this->sunat_status,
            'order' => $this->whenLoaded('order', fn () => [
                'id' => $this->order->id,
                'channel' => $this->order->channel?->value,
                'seller' => $this->order->relationLoaded('seller') ? $this->order->seller?->name : null,
                'items' => $this->order->relationLoaded('items') ? OrderItemResource::collection($this->order->items) : [],
                'payment' => $this->order->relationLoaded('latestPayment') && $this->order->latestPayment
                    ? new PaymentResource($this->order->latestPayment)
                    : null,
                'shipping_cost' => (float) $this->order->shipping_cost,
                'discount' => (float) $this->order->discount,
            ]),
        ];
    }
}
