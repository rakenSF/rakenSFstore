<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\Api\AddressController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CheckoutOptionsController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentWebhookController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ReviewController;
use Illuminate\Support\Facades\Route;

/*
| Todas las rutas tienen el prefijo /api. Autenticación por token Bearer (Sanctum).
*/

// ---------- Autenticación ----------
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

// ---------- Público ----------
Route::middleware('throttle:api')->group(function () {
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/{slug}', [ProductController::class, 'show']);
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/brands', [CategoryController::class, 'brands']);
    Route::get('/payment-methods', [CheckoutOptionsController::class, 'paymentMethods']);
});

// Webhooks de pasarelas: públicos, autenticados por firma HMAC.
Route::post('/webhooks/payments/{provider}', PaymentWebhookController::class)
    ->middleware('throttle:webhooks')
    ->where('provider', '[a-z0-9_-]+');

// ---------- Usuario autenticado ----------
Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);

    Route::apiResource('addresses', AddressController::class);

    Route::get('/cart', [CartController::class, 'show']);
    Route::delete('/cart', [CartController::class, 'clear']);
    Route::post('/cart/items', [CartController::class, 'store']);
    Route::patch('/cart/items/{item}', [CartController::class, 'update'])->whereNumber('item');
    Route::delete('/cart/items/{item}', [CartController::class, 'destroy'])->whereNumber('item');

    Route::post('/coupons/check', [CheckoutOptionsController::class, 'checkCoupon']);

    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store']);
    Route::get('/orders/{order}', [OrderController::class, 'show'])->whereNumber('order');
    Route::post('/orders/{order}/pay', [OrderController::class, 'pay'])->whereNumber('order');
    Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel'])->whereNumber('order');

    Route::get('/reviews', [ReviewController::class, 'index']);
    Route::post('/reviews', [ReviewController::class, 'store']);

    // ---------- Panel admin (solo super_admin) ----------
    Route::prefix('admin')->name('admin.')->middleware('admin')->group(function () {
        Route::apiResource('products', Admin\ProductController::class);
        Route::post('products/{product}/variants', [Admin\ProductVariantController::class, 'store']);
        Route::put('variants/{variant}', [Admin\ProductVariantController::class, 'update']);
        Route::patch('variants/{variant}', [Admin\ProductVariantController::class, 'update']);
        Route::delete('variants/{variant}', [Admin\ProductVariantController::class, 'destroy']);
        Route::get('inventory', [Admin\ProductVariantController::class, 'inventory']);
        Route::post('products/{product}/images', [Admin\ProductImageController::class, 'store']);
        Route::delete('images/{image}', [Admin\ProductImageController::class, 'destroy']);

        Route::apiResource('categories', Admin\CategoryController::class)->except('show');
        Route::apiResource('brands', Admin\BrandController::class)->except('show');
        Route::apiResource('coupons', Admin\CouponController::class);

        Route::get('orders', [Admin\OrderController::class, 'index']);
        Route::get('orders/{order}', [Admin\OrderController::class, 'show']);
        Route::patch('orders/{order}/status', [Admin\OrderController::class, 'updateStatus']);
        Route::patch('orders/{order}/shipment', [Admin\OrderController::class, 'updateShipment']);

        Route::get('reviews', [Admin\ReviewController::class, 'index']);
        Route::patch('reviews/{review}', [Admin\ReviewController::class, 'update']);
        Route::delete('reviews/{review}', [Admin\ReviewController::class, 'destroy']);

        Route::get('users', [Admin\UserController::class, 'index']);
        Route::patch('users/{user}/active', [Admin\UserController::class, 'updateActive']);

        Route::get('reports', [Admin\ReportController::class, 'index']);
    });
});
