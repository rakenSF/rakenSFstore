<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Orders\CheckCouponRequest;
use App\Models\Coupon;
use App\Payments\PaymentGatewayManager;
use Illuminate\Http\JsonResponse;

class CheckoutOptionsController extends Controller
{
    /** Métodos de pago habilitados para mostrar en el checkout. */
    public function paymentMethods(PaymentGatewayManager $gateways): JsonResponse
    {
        return response()->json(['methods' => $gateways->available()]);
    }

    /** Previsualiza un cupón sobre un subtotal (el cálculo definitivo se hace al crear el pedido). */
    public function checkCoupon(CheckCouponRequest $request): JsonResponse
    {
        $data = $request->validated();

        $coupon = Coupon::where('code', strtoupper(trim($data['code'])))->first();

        if (! $coupon || ! $coupon->isValid()) {
            return response()->json(['message' => 'El cupón no existe o ha expirado.', 'errors' => [
                'code' => ['El cupón no existe o ha expirado.'],
            ]], 422);
        }

        return response()->json([
            'code' => $coupon->code,
            'type' => $coupon->type,
            'discount' => $coupon->discountFor((float) $data['subtotal']),
        ]);
    }
}
