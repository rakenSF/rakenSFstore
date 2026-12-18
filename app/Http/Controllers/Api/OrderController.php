<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Orders\ChangePaymentMethodRequest;
use App\Http\Requests\Orders\PayOrderRequest;
use App\Http\Requests\Orders\StoreOrderRequest;
use App\Http\Resources\OrderResource;
use App\Http\Resources\PaymentResource;
use App\Models\Order;
use App\Services\CheckoutService;
use App\Services\OrderStatusService;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $orders = $request->user()->orders()
            ->with(['latestPayment', 'shipment'])
            ->withCount('items')
            ->latest('id')
            ->paginate(10);

        return OrderResource::collection($orders);
    }

    public function show(Request $request, int $order): OrderResource
    {
        return new OrderResource($this->findOwn($request, $order)->load(['items.variant', 'coupon', 'latestPayment', 'shipment', 'document']));
    }

    public function store(StoreOrderRequest $request, CheckoutService $checkout): JsonResponse
    {
        $address = $request->user()->addresses()->findOrFail($request->validated('address_id'));

        $order = $checkout->checkout(
            $request->user(),
            $address,
            $request->validated('coupon_code'),
            $request->validated('payment_method'),
            $request->validated('billing'),
        );

        return (new OrderResource($order->load(['items', 'coupon', 'latestPayment', 'shipment', 'document'])))
            ->response()
            ->setStatusCode(201);
    }

    /** Pago del pedido (hoy simulado). */
    public function pay(PayOrderRequest $request, int $order, PaymentService $payments): JsonResponse
    {
        $model = $this->findOwn($request, $order);
        $payment = $payments->pay($model, $request->validated());

        return response()->json([
            'payment' => new PaymentResource($payment),
            'order' => new OrderResource($model->refresh()->load(['items', 'coupon', 'latestPayment', 'shipment', 'document'])),
        ]);
    }

    /** Cambia el medio de pago mientras el pedido no esté pagado. */
    public function changePaymentMethod(ChangePaymentMethodRequest $request, int $order, PaymentService $payments): OrderResource
    {
        $model = $this->findOwn($request, $order);
        $payments->changeMethod($model, $request->validated('payment_method'));

        return new OrderResource($model->refresh()->load(['items', 'coupon', 'latestPayment', 'shipment', 'document']));
    }

    /** El cliente solo puede cancelar mientras el pedido está pendiente de pago. */
    public function cancel(Request $request, int $order, OrderStatusService $statuses): OrderResource
    {
        $model = $this->findOwn($request, $order);

        if ($model->status !== OrderStatus::Pendiente) {
            throw ValidationException::withMessages(['order' => 'Solo puedes cancelar pedidos pendientes de pago.']);
        }

        $model = $statuses->transition($model, OrderStatus::Cancelado);

        return new OrderResource($model->load(['items', 'coupon', 'latestPayment', 'shipment', 'document']));
    }

    private function findOwn(Request $request, int $id): Order
    {
        return $request->user()->orders()->findOrFail($id);
    }
}
