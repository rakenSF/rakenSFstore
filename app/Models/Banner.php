<?php

namespace App\Models;

use Database\Factories\BannerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/** Imagen promocional de la portada (carrusel principal o franja de marca). */
#[Fillable(['placement', 'title', 'link', 'position', 'active', 'starts_at', 'ends_at'])]
class Banner extends Model
{
    /** @use HasFactory<BannerFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'active' => 'boolean',
            'position' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }

    /**
     * Tamaño exacto (en px) que debe tener la imagen de cada ubicación.
     *
     * @return array{width: int, height: int, label: string}
     */
    public static function sizeFor(string $placement): array
    {
        return config("store.banners.{$placement}");
    }

    /** Banners activos y dentro de sus fechas de vigencia, en el orden definido. */
    public function scopeVisible(Builder $query): void
    {
        $query->where('active', true)
            ->where(fn (Builder $q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn (Builder $q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
            ->orderBy('position')
            ->orderBy('id');
    }

    public function imageUrl(): string
    {
        return Storage::disk('public')->url($this->image_path);
    }

    public function mobileImageUrl(): ?string
    {
        return $this->image_mobile_path ? Storage::disk('public')->url($this->image_mobile_path) : null;
    }

    /** Borra los archivos de imagen del disco. */
    public function deleteFiles(): void
    {
        Storage::disk('public')->delete(array_filter([$this->image_path, $this->image_mobile_path]));
    }
}
