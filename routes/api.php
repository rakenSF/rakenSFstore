<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\Api\AddressController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BannerController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CheckoutOptionsController;
use App\Http\Controllers\Api\DocumentLookupController;
use App\Http\Controllers\Api\GuestOrderController;
use App\Http\Controllers\Api\NewsletterController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentWebhookController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\SaleDocumentController;
use App\Http\Controllers\Pos\PosController;
use Illuminate\Support\Facades\Route;

/*
| Todas las rutas tienen el prefijo /api. Autenticación por token Bearer (Sanctum).
*/

// ---------- Autenticación ----------
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
// ---------- Compras sin cuenta (invitados) ----------
Route::prefix('guest')->middleware('throttle:guest')->group(function () {
    Route::post('checkout', [GuestOrderController::class, 'store']);
    Route::get('orders/{order}', [GuestOrderController::class, 'show'])->whereNumber('order');
    Route::post('orders/{order}/pay', [GuestOrderController::class, 'pay'])->whereNumber('order');
    Route::patch('orders/{order}/payment-method', [GuestOrderController::class, 'changePaymentMethod'])->whereNumber('order');
    Route::get('documents/{document}', [GuestOrderController::class, 'document'])->whereNumber('document');
});

// ---------- Autocompletado por DNI (RENIEC) y RUC (SUNAT): también para compras sin cuenta ----------
Route::middleware('throttle:lookup')->group(function () {
    Route::get('/lookup/dni/{dni}', [DocumentLookupController::class, 'person']);
    Route::get('/lookup/ruc/{ruc}', [DocumentLookupController::class, 'company']);
});

Route::post('/newsletter', [NewsletterController::class, 'store'])->middleware('throttle:newsletter');

// ---------- Público ----------
Route::middleware('throttle:api')->group(function () {
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/facets', [ProductController::class, 'facets']);
    Route::get('/products/{slug}', [ProductController::class, 'show']);
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/brands', [CategoryController::class, 'brands']);
    Route::get('/payment-methods', [CheckoutOptionsController::class, 'paymentMethods']);
    Route::get('/checkout/options', [CheckoutOptionsController::class, 'options']);
    Route::get('/banners', [BannerController::class, 'index']);
    Route::post('/cart/preview', [CartController::class, 'preview']);
    Route::post('/coupons/check', [CheckoutOptionsController::class, 'checkCoupon']);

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
    Route::post('/cart/merge', [CartController::class, 'merge']);
    Route::patch('/cart/items/{item}', [CartController::class, 'update'])->whereNumber('item');
    Route::delete('/cart/items/{item}', [CartController::class, 'destroy'])->whereNumber('item');

    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store']);
    Route::get('/orders/{order}', [OrderController::class, 'show'])->whereNumber('order');
    Route::post('/orders/{order}/pay', [OrderController::class, 'pay'])->whereNumber('order');
    Route::patch('/orders/{order}/payment-method', [OrderController::class, 'changePaymentMethod'])->whereNumber('order');
    Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel'])->whereNumber('order');

    Route::get('/reviews', [ReviewController::class, 'index']);
    Route::post('/reviews', [ReviewController::class, 'store']);

    // ---------- Comprobantes (cliente dueño, vendedor de la venta o admin) ----------
    Route::get('/documents/{document}', [SaleDocumentController::class, 'show'])->whereNumber('document');

    // ---------- Caja / tienda física (vendedores y admin) ----------
    Route::prefix('pos')->middleware('staff')->group(function () {
        Route::get('products', [PosController::class, 'products']);
        Route::get('sales', [PosController::class, 'index']);
        Route::post('sales', [PosController::class, 'store']);
        Route::get('sales/{order}', [PosController::class, 'show'])->whereNumber('order');
    });

    // ---------- Panel admin (solo super_admin) ----------
    Route::prefix('admin')->name('admin.')->middleware('admin')->group(function () {
        Route::apiResource('products', Admin\ProductController::class);
        Route::post('products/{product}/variants', [Admin\ProductVariantController::class, 'store']);
        Route::put('variants/{variant}', [Admin\ProductVariantController::class, 'update']);
        Route::patch('variants/{variant}', [Admin\ProductVariantController::class, 'update']);
        Route::delete('variants/{variant}', [Admin\ProductVariantController::class, 'destroy']);
        Route::get('inventory', [Admin\ProductVariantController::class, 'inventory']);
        Route::post('products/{product}/images', [Admin\ProductImageController::class, 'store']);
        Route::patch('products/{product}/images/order', [Admin\ProductImageController::class, 'reorder']);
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

        Route::post('users', [Admin\UserController::class, 'store']);
        Route::patch('users/{user}/role', [Admin\UserController::class, 'updateRole']);

        Route::get('suppliers', [Admin\SupplierController::class, 'index']);
        Route::post('suppliers', [Admin\SupplierController::class, 'store']);
        Route::put('suppliers/{supplier}', [Admin\SupplierController::class, 'update']);

        Route::get('purchases', [Admin\PurchaseController::class, 'index']);
        Route::post('purchases', [Admin\PurchaseController::class, 'store']);
        Route::get('purchases/{purchase}', [Admin\PurchaseController::class, 'show']);
        Route::post('purchases/{purchase}/void', [Admin\PurchaseController::class, 'void']);

        Route::get('stock-movements', [Admin\StockMovementController::class, 'index']);
        Route::get('documents', [Admin\SaleDocumentController::class, 'index']);

        Route::post('categories/{category}/image', [Admin\CategoryImageController::class, 'store']);
        Route::delete('categories/{category}/image', [Admin\CategoryImageController::class, 'destroy']);

        Route::get('banners', [Admin\BannerController::class, 'index']);
        Route::post('banners', [Admin\BannerController::class, 'store']);
        Route::patch('banners/reorder', [Admin\BannerController::class, 'reorder']);
        Route::post('banners/{banner}', [Admin\BannerController::class, 'update'])->whereNumber('banner');
        Route::delete('banners/{banner}', [Admin\BannerController::class, 'destroy'])->whereNumber('banner');

        Route::get('reports', [Admin\ReportController::class, 'index']);
    });
});
