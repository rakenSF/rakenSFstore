<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Admin\UpdateOrderStatusRequest;
use App\Http\Requests\Admin\UpdateShipmentRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderStatusService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class OrderController extends Controller
{
    public function index(AdminListRequest $request): AnonymousResourceCollection
    {
        $orders = Order::query()
            ->with(['user', 'seller', 'latestPayment', 'shipment'])
            ->when($request->validated('channel'), fn ($q, $channel) => $q->where('channel', $channel))
            ->withCount('items')
            ->when($request->validated('status'), fn ($q, $status) => $q->where('status', $status))
            ->when($request->validated('q'), function ($q, $term) {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where(fn ($w) => $w
                    ->when(ctype_digit($term), fn ($w) => $w->orWhere('id', (int) $term))
                    ->orWhereHas('user', fn ($u) => $u->where('email', 'like', $like)->orWhere('name', 'like', $like)));
            })
            ->when($request->validated('from'), fn ($q, $from) => $q->whereDate('created_at', '>=', $from))
            ->when($request->validated('to'), fn ($q, $to) => $q->whereDate('created_at', '<=', $to))
            ->latest('id')
            ->paginate($request->perPage());

        return OrderResource::collection($orders);
    }

    public function show(Order $order): OrderResource
    {
        return new OrderResource($order->load(['user', 'seller', 'document', 'items.variant', 'coupon', 'latestPayment', 'shipment']));
    }

    public function updateStatus(UpdateOrderStatusRequest $request, Order $order, OrderStatusService $statuses): OrderResource
    {
        $order = $statuses->transition($order, OrderStatus::from($request->validated('status')));

        return $this->show($order);
    }

    public function updateShipment(UpdateShipmentRequest $request, Order $order): OrderResource
    {
        $order->shipment()->updateOrCreate([], $request->validated());

        return $this->show($order);
    }
}
