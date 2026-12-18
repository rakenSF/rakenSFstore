<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['recipient', 'document_number', 'street', 'reference', 'district', 'province', 'department', 'phone'])]
class Address extends Model
{
    use HasFactory;

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Copia de la dirección que se guarda en el pedido. */
    public function toSnapshot(): array
    {
        return $this->only(['recipient', 'document_number', 'street', 'reference', 'district', 'province', 'department', 'phone']);
    }
}
