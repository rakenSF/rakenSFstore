<?php

namespace App\Services;

use App\Enums\StockMovementType;
use App\Models\ProductVariant;
use App\Models\Purchase;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Registro de compras a proveedores. Cada línea funciona como en Odoo:
 * cantidad × valor unitario (sin IGV) − % de descuento = subtotal; luego se aplica el impuesto.
 * Al registrar la compra sube el stock y se recalcula el costo promedio ponderado.
 */
class PurchaseService
{
    public function __construct(private StockService $stock) {}

    /**
     * Importes de una línea, redondeados a céntimos.
     *
     * @return array{gross: float, discount: float, subtotal: float, tax_amount: float, total: float, net_unit_cost: float}
     */
    public static function lineAmounts(int $quantity, float $unitCost, float $discountPercent, float $taxRate): array
    {
        $gross = round($quantity * $unitCost, 2);
        $discount = round($gross * $discountPercent / 100, 2);
        $subtotal = round($gross - $discount, 2);
        $taxAmount = round($subtotal * $taxRate / 100, 2);

        return [
            'gross' => $gross,
            'discount' => $discount,
            'subtotal' => $subtotal,
            'tax_amount' => $taxAmount,
            'total' => round($subtotal + $taxAmount, 2),
            // Costo real por unidad (el IGV de compra es crédito fiscal, no forma parte del costo).
            'net_unit_cost' => $unitCost * (1 - $discountPercent / 100),
        ];
    }

    /**
     * @param  array{supplier_id: int, document_type: string, series: string, number: string, issue_date: string, notes?: ?string, items: list<array{variant_id: int, quantity: int, unit_cost: float, discount_percent?: float, tax_rate: float}>}  $data
     */
    public function register(array $data, User $user): Purchase
    {
        return DB::transaction(function () use ($data, $user) {
            // Bloqueo en orden de ID para evitar deadlocks con ventas simultáneas.
            $variants = ProductVariant::with('product:id,name')
                ->whereIn('id', collect($data['items'])->pluck('variant_id'))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lines = collect($data['items'])->map(function (array $item) use ($variants) {
                $variant = $variants->get($item['variant_id']);
                $amounts = self::lineAmounts(
                    (int) $item['quantity'],
                    (float) $item['unit_cost'],
                    (float) ($item['discount_percent'] ?? 0),
                    (float) $item['tax_rate'],
                );

                return ['item' => $item, 'variant' => $variant, 'amounts' => $amounts];
            });

            $purchase = Purchase::create([
                'supplier_id' => $data['supplier_id'],
                'user_id' => $user->id,
                'document_type' => $data['document_type'],
                'series' => strtoupper(trim($data['series'])),
                'number' => trim($data['number']),
                'issue_date' => $data['issue_date'],
                'notes' => $data['notes'] ?? null,
                'discount_total' => $lines->sum(fn ($l) => $l['amounts']['discount']),
                'subtotal' => $lines->sum(fn ($l) => $l['amounts']['subtotal']),
                'tax_total' => $lines->sum(fn ($l) => $l['amounts']['tax_amount']),
                'total' => $lines->sum(fn ($l) => $l['amounts']['total']),
                'status' => 'registrada',
            ]);

            foreach ($lines as ['item' => $item, 'variant' => $variant, 'amounts' => $amounts]) {
                $quantity = (int) $item['quantity'];

                $purchase->items()->create([
                    'variant_id' => $variant->id,
                    'description' => trim($variant->product->name.' '.($variant->name ? "({$variant->name})" : '')),
                    'quantity' => $quantity,
                    'unit_cost' => $item['unit_cost'],
                    'discount_percent' => $item['discount_percent'] ?? 0,
                    'tax_rate' => $item['tax_rate'],
                    'subtotal' => $amounts['subtotal'],
                    'tax_amount' => $amounts['tax_amount'],
                    'total' => $amounts['total'],
                ]);

                $variant->cost = $this->weightedCost($variant, $quantity, $amounts['net_unit_cost']);
                $this->stock->move($variant, $quantity, StockMovementType::Compra, $purchase, $amounts['net_unit_cost'],
                    "{$purchase->series}-{$purchase->number}");
            }

            return $purchase;
        });
    }

    /** Anula una compra y retira del stock lo que había ingresado. */
    public function void(Purchase $purchase): Purchase
    {
        return DB::transaction(function () use ($purchase) {
            $purchase = Purchase::whereKey($purchase->id)->lockForUpdate()->firstOrFail();

            if ($purchase->isVoided()) {
                throw ValidationException::withMessages(['purchase' => 'Esta compra ya está anulada.']);
            }

            $variants = ProductVariant::whereIn('id', $purchase->items()->pluck('variant_id'))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            foreach ($purchase->items as $item) {
                $variant = $variants->get($item->variant_id);

                if ($variant->stock < $item->quantity) {
                    throw ValidationException::withMessages([
                        'purchase' => "No se puede anular: de {$item->description} quedan {$variant->stock} unidades y la compra ingresó {$item->quantity}.",
                    ]);
                }

                $this->stock->move($variant, -$item->quantity, StockMovementType::AnulacionCompra, $purchase, (float) $item->unit_cost,
                    "Anulación {$purchase->series}-{$purchase->number}");
            }

            $purchase->status = 'anulada';
            $purchase->save();

            return $purchase;
        });
    }

    /** Costo promedio ponderado tras ingresar $quantity unidades a $unitCost. */
    private function weightedCost(ProductVariant $variant, int $quantity, float $unitCost): float
    {
        $currentStock = max(0, $variant->stock);
        $currentCost = $variant->cost !== null ? (float) $variant->cost : $unitCost;
        $totalUnits = $currentStock + $quantity;

        return $totalUnits > 0
            ? round((($currentStock * $currentCost) + ($quantity * $unitCost)) / $totalUnits, 4)
            : $unitCost;
    }
}
