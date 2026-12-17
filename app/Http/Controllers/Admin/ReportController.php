<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    /** Resumen de ventas. Por defecto, últimos 30 días. */
    public function index(AdminListRequest $request): JsonResponse
    {
        $from = Carbon::parse($request->validated('from') ?? now()->subDays(29))->startOfDay();
        $to = Carbon::parse($request->validated('to') ?? now())->endOfDay();
        $paid = array_map(fn ($s) => $s->value, OrderStatus::paidStates());

        $orders = Order::whereBetween('created_at', [$from, $to]);
        $paidOrders = (clone $orders)->whereIn('status', $paid);

        $revenue = (float) (clone $paidOrders)->sum('total');
        $paidCount = (clone $paidOrders)->count();

        $byStatus = (clone $orders)
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $salesByDay = (clone $paidOrders)
            ->selectRaw('DATE(created_at) as day, COUNT(*) as orders, SUM(total) as revenue')
            ->groupBy('day')
            ->orderBy('day')
            ->get()
            ->map(fn ($r) => ['day' => (string) $r->day, 'orders' => (int) $r->orders, 'revenue' => round((float) $r->revenue, 2)]);

        $topProducts = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereIn('orders.status', $paid)
            ->whereBetween('orders.created_at', [$from, $to])
            ->selectRaw('order_items.product_name, order_items.sku, SUM(order_items.quantity) as units, SUM(order_items.quantity * order_items.unit_price) as revenue')
            ->groupBy('order_items.product_name', 'order_items.sku')
            ->orderByDesc('units')
            ->limit(10)
            ->get()
            ->map(fn ($r) => [
                'product_name' => $r->product_name,
                'sku' => $r->sku,
                'units' => (int) $r->units,
                'revenue' => round((float) $r->revenue, 2),
            ]);

        $lowStock = ProductVariant::with('product:id,name,slug')
            ->where('stock', '<=', 5)
            ->orderBy('stock')
            ->limit(15)
            ->get()
            ->map(fn ($v) => [
                'id' => $v->id,
                'sku' => $v->sku,
                'name' => $v->name,
                'product' => $v->product->name,
                'stock' => $v->stock,
            ]);

        return response()->json([
            'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'revenue' => round($revenue, 2),
            'paid_orders' => $paidCount,
            'average_ticket' => $paidCount ? round($revenue / $paidCount, 2) : 0,
            'orders_by_status' => collect(OrderStatus::values())->mapWithKeys(fn ($s) => [$s => (int) ($byStatus[$s] ?? 0)]),
            'new_customers' => User::where('role', Role::Cliente)->whereBetween('created_at', [$from, $to])->count(),
            'sales_by_day' => $salesByDay,
            'top_products' => $topProducts,
            'low_stock' => $lowStock,
        ]);
    }
}
