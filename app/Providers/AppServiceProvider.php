<?php

namespace App\Providers;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductSpec;
use App\Models\ProductVariant;
use App\Payments\PaymentGatewayManager;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(PaymentGatewayManager::class);
    }

    public function boot(): void
    {
        JsonResource::withoutWrapping();

        $this->flushCatalogCacheOnChanges();

        // Login: 5 intentos/min por email+IP y 20/min por IP (frena fuerza bruta y relleno de credenciales).
        RateLimiter::for('login', function (Request $request) {
            $email = Str::lower((string) $request->input('email'));

            return [
                Limit::perMinute(5)->by('login:'.$email.'|'.$request->ip()),
                Limit::perMinute(20)->by('login-ip:'.$request->ip()),
            ];
        });

        RateLimiter::for('register', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));

        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by($request->user()?->id ?: $request->ip()));

        // Consultas DNI/RUC: cada una gasta cuota del proveedor y devuelve datos personales.
        // Sin sesión el DNI se limita mucho más que el RUC: devuelve nombres de personas reales.
        RateLimiter::for('lookup', function (Request $request) {
            if ($user = $request->user('sanctum')) {
                return Limit::perMinute(20)->by('user:'.$user->id);
            }

            if ($request->is('api/lookup/dni/*')) {
                return [
                    Limit::perMinute(3)->by('dni-min:'.$request->ip()),
                    Limit::perDay(10)->by('dni-day:'.$request->ip()),
                ];
            }

            return Limit::perMinute(10)->by('ruc:'.$request->ip());
        });
        // Compras de invitados: crear y pagar pedidos sin cuenta.
        RateLimiter::for('guest', fn (Request $request) => Limit::perMinute(30)->by($request->ip()));
        RateLimiter::for('newsletter', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));
        RateLimiter::for('webhooks', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));
    }

    /**
     * Los filtros del catálogo se guardan en caché: se invalidan al cambiar productos,
     * especificaciones, marcas o categorías, y los precios (no el stock, que cambia con cada venta).
     */
    private function flushCatalogCacheOnChanges(): void
    {
        $flush = fn () => Product::flushCatalogCache();

        foreach ([Product::class, ProductSpec::class, Brand::class, Category::class] as $model) {
            $model::saved($flush);
            $model::deleted($flush);
        }

        ProductVariant::saved(function (ProductVariant $variant) use ($flush) {
            if ($variant->wasRecentlyCreated || $variant->wasChanged('price')) {
                $flush();
            }
        });
        ProductVariant::deleted($flush);
    }
}
