<?php

namespace App\Http\Resources;

use App\Models\Purchase;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Purchase */
class PurchaseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'supplier' => new SupplierResource($this->whenLoaded('supplier')),
            'registered_by' => $this->whenLoaded('user', fn () => $this->user?->name),
            'document_type' => $this->document_type,
            'series' => $this->series,
            'number' => $this->number,
            'code' => "{$this->series}-{$this->number}",
            'issue_date' => $this->issue_date?->toDateString(),
            'discount_total' => (float) $this->discount_total,
            'subtotal' => (float) $this->subtotal,
            'tax_total' => (float) $this->tax_total,
            'total' => (float) $this->total,
            'notes' => $this->notes,
            'status' => $this->status,
            'items_count' => $this->whenCounted('items'),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'variant_id' => $item->variant_id,
                'sku' => $item->variant?->sku,
                'description' => $item->description,
                'quantity' => $item->quantity,
                'unit_cost' => (float) $item->unit_cost,
                'discount_percent' => (float) $item->discount_percent,
                'tax_rate' => (float) $item->tax_rate,
                'subtotal' => (float) $item->subtotal,
                'tax_amount' => (float) $item->tax_amount,
                'total' => (float) $item->total,
            ])),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
