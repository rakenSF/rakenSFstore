<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'channel' => $this->channel?->value ?? 'web',
            'status' => $this->status->value,
            'subtotal' => (float) $this->subtotal,
            'discount' => (float) $this->discount,
            'shipping_cost' => (float) $this->shipping_cost,
            'total' => (float) $this->total,
            'shipping_address' => $this->shipping_address,
            'billing' => $this->billing,
            // Compras sin cuenta: datos de contacto del invitado.
            'customer' => $this->user_id === null && $this->customer_name ? [
                'name' => $this->customer_name,
                'email' => $this->customer_email,
                'phone' => $this->customer_phone,
            ] : null,
            'is_guest' => $this->guest_token_hash !== null,
            'seller' => $this->whenLoaded('seller', fn () => $this->seller ? ['id' => $this->seller->id, 'name' => $this->seller->name] : null),
            'document' => $this->whenLoaded('document', fn () => $this->document ? new SaleDocumentResource($this->document) : null),
            'coupon' => $this->whenLoaded('coupon', fn () => $this->coupon?->code),
            'user' => $this->whenLoaded('user', fn () => $this->user === null ? null : [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
            ]),
            'items' => OrderItemResource::collection($this->whenLoaded('items')),
            'items_count' => $this->whenCounted('items'),
            'payment' => new PaymentResource($this->whenLoaded('latestPayment')),
            'shipment' => new ShipmentResource($this->whenLoaded('shipment')),
            'allowed_transitions' => array_map(fn ($s) => $s->value, $this->resource->allowedTransitions()),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
