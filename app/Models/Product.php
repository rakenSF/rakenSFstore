<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

#[Fillable(['category_id', 'brand_id', 'name', 'slug', 'description', 'highlights', 'active'])]
class Product extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return [
            'active' => 'boolean',
            'highlights' => 'array',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class);
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('position');
    }

    /** Versión del catálogo: forma parte de las claves de caché (filtros del catálogo). */
    public static function catalogVersion(): string
    {
        return (string) Cache::get('catalog:version', '0');
    }

    /** Invalida la caché del catálogo (se llama al cambiar productos, precios, marcas...). */
    public static function flushCatalogCache(): void
    {
        Cache::forever('catalog:version', (string) Str::uuid());
    }

    /** Solo la portada (la imagen con menor posición): para listados, carrito y caja. */
    public function coverImage(): HasOne
    {
        return $this->hasOne(ProductImage::class)->ofMany(['position' => 'min', 'id' => 'min']);
    }

    public function specs(): HasMany
    {
        return $this->hasMany(ProductSpec::class)->orderBy('position')->orderBy('id');
    }

    /** Líneas de pedido de todas sus variantes (para ordenar por más vendidos). */
    public function orderItems(): HasManyThrough
    {
        return $this->hasManyThrough(OrderItem::class, ProductVariant::class, 'product_id', 'variant_id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function approvedReviews(): HasMany
    {
        return $this->reviews()->where('approved', true);
    }

    public function scopeActive(Builder $query): void
    {
        $query->where('active', true);
    }
}
