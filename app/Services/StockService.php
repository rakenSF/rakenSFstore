<?php

namespace App\Services;

use App\Enums\StockMovementType;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

/**
 * Único lugar donde cambia el stock. Cada cambio queda registrado en el kardex
 * (stock_movements) con su motivo, el documento de origen y el saldo resultante.
 * Quien llama debe haber bloqueado la variante (lockForUpdate) dentro de una transacción.
 */
class StockService
{
    public function move(
        ProductVariant $variant,
        int $quantity,
        StockMovementType $type,
        ?Model $source = null,
        ?float $unitCost = null,
        ?string $note = null,
    ): StockMovement {
        if ($quantity === 0) {
            throw ValidationException::withMessages(['quantity' => 'La cantidad del movimiento no puede ser cero.']);
        }

        if ($variant->stock + $quantity < 0) {
            throw ValidationException::withMessages([
                'stock' => "Stock insuficiente para {$variant->sku}: hay {$variant->stock} y se necesitan ".abs($quantity).'.',
            ]);
        }

        $variant->stock += $quantity;
        $variant->save();

        return StockMovement::create([
            'variant_id' => $variant->id,
            'user_id' => Auth::id(),
            'type' => $type,
            'quantity' => $quantity,
            'stock_after' => $variant->stock,
            'unit_cost' => $unitCost ?? $variant->cost,
            'source_type' => $source?->getMorphClass(),
            'source_id' => $source?->getKey(),
            'note' => $note,
        ]);
    }
}
