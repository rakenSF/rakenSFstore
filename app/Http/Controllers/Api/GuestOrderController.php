<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Orders\ChangePaymentMethodRequest;
use App\Http\Requests\Orders\GuestCheckoutRequest;
use App\Http\Requests\Orders\PayOrderRequest;
use App\Http\Resources\OrderResource;
use App\Http\Resources\PaymentResource;
use App\Http\Resources\SaleDocumentResource;
use App\Models\Order;
use App\Models\SaleDocument;
use App\Services\CheckoutService;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Pedidos de invitados (sin cuenta). El acceso a cada pedido se prueba con el código secreto
 * que se entregó al crearlo, enviado en el encabezado X-Guest-Token (nunca en la URL, para que
 * no quede en registros del servidor ni en el historial). Si no coincide, se responde 404.
 */
class GuestOrderController extends Controller
{
    private const RELATIONS = ['items.variant', 'coupon', 'latestPayment', 'shipment', 'document'];

    public function store(GuestCheckoutRequest $request, CheckoutService $checkout): JsonResponse
    {
        $data = $request->validated();

        [$order, $token] = $checkout->guestCheckout(
            $data['items'],
            $data['contact'],
            $data['address'],
            $data['coupon_code'] ?? null,
            $data['payment_method'],
            $data['billing'] ?? null,
        );

        return response()->json([
            'order' => new OrderResource($order->load(self::RELATIONS)),
            'token' => $token,
        ], 201);
    }

    public function show(Request $request, int $order): OrderResource
    {
        return new OrderResource($this->findWithToken($request, $order)->load(self::RELATIONS));
    }

    public function pay(PayOrderRequest $request, int $order, PaymentService $payments): JsonResponse
    {
        $model = $this->findWithToken($request, $order);
        $payment = $payments->pay($model, $request->validated());

        return response()->json([
            'payment' => new PaymentResource($payment),
            'order' => new OrderResource($model->refresh()->load(self::RELATIONS)),
        ]);
    }

    public function changePaymentMethod(ChangePaymentMethodRequest $request, int $order, PaymentService $payments): OrderResource
    {
        $model = $this->findWithToken($request, $order);
        $payments->changeMethod($model, $request->validated('payment_method'));

        return new OrderResource($model->refresh()->load(self::RELATIONS));
    }

    public function document(Request $request, SaleDocument $document): JsonResponse
    {
        $this->findWithToken($request, $document->order_id);
        $document->load(['order.items', 'order.latestPayment', 'order.seller']);

        return response()->json([
            'document' => new SaleDocumentResource($document),
            'company' => config('store.company'),
        ]);
    }

    private function findWithToken(Request $request, int $id): Order
    {
        $order = Order::whereKey($id)->whereNull('user_id')->whereNotNull('guest_token_hash')->first();
        $token = (string) $request->header('X-Guest-Token', '');

        abort_unless($order && $token !== '' && hash_equals($order->guest_token_hash, hash('sha256', $token)), 404);

        return $order;
    }
}
