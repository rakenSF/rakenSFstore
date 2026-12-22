<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderChannel;
use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\Purchase;
use App\Models\SaleDocument;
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

        $summary = $this->paidSummary($from, $to, $paid);

        // Período anterior de la misma duración, para comparar sin pedir el reporte dos veces.
        $days = (int) $from->diffInDays($to->copy()->startOfDay()) + 1;
        $previous = $this->paidSummary($from->copy()->subDays($days), $from->copy()->subSecond(), $paid);

        $byStatus = (clone $orders)
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $salesByDay = (clone $paidOrders)
            ->selectRaw("DATE(created_at) as day, COUNT(*) as orders, SUM(total) as revenue, SUM(CASE WHEN channel = 'tienda' THEN total ELSE 0 END) as store_revenue")
            ->groupBy('day')
            ->orderBy('day')
            ->get()
            ->map(fn ($r) => [
                'day' => (string) $r->day,
                'orders' => (int) $r->orders,
                'revenue' => round((float) $r->revenue, 2),
                'web' => round((float) $r->revenue - (float) $r->store_revenue, 2),
                'tienda' => round((float) $r->store_revenue, 2),
            ]);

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

        // ---------- Contabilidad del período ----------
        $igvRate = (float) config('store.documents.igv_rate', 18);

        $revenueByChannel = (clone $paidOrders)
            ->selectRaw('channel, COUNT(*) as orders, SUM(total) as revenue')
            ->groupBy('channel')
            ->get()
            ->mapWithKeys(fn ($r) => [$r->channel instanceof OrderChannel ? $r->channel->value : (string) $r->channel => [
                'orders' => (int) $r->orders,
                'revenue' => round((float) $r->revenue, 2),
            ]]);

        // Costo de lo vendido con el costo registrado al momento de cada venta.
        $costRow = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereIn('orders.status', $paid)
            ->whereBetween('orders.created_at', [$from, $to])
            ->selectRaw('SUM(order_items.quantity * order_items.unit_price) as sales, SUM(CASE WHEN order_items.unit_cost IS NULL THEN 0 ELSE order_items.quantity * order_items.unit_cost END) as cost, SUM(CASE WHEN order_items.unit_cost IS NULL THEN order_items.quantity * order_items.unit_price ELSE 0 END) as sales_without_cost')
            ->first();

        $productSalesNet = round(((float) $costRow->sales - (float) $costRow->sales_without_cost) / (1 + $igvRate / 100), 2);
        $costOfSales = round((float) $costRow->cost, 2);

        $purchases = Purchase::where('status', 'registrada')->whereBetween('issue_date', [$from->toDateString(), $to->toDateString()]);
        $purchasesTotal = round((float) (clone $purchases)->sum('total'), 2);
        $purchasesTax = round((float) (clone $purchases)->sum('tax_total'), 2);
        $salesIgv = round((float) SaleDocument::where('status', 'emitido')->whereBetween('issued_at', [$from, $to])->sum('igv'), 2);

        $salesBySeller = Order::query()
            ->where('channel', OrderChannel::Tienda)
            ->whereIn('status', $paid)
            ->whereBetween('created_at', [$from, $to])
            ->whereNotNull('seller_id')
            ->selectRaw('seller_id, COUNT(*) as orders, SUM(total) as revenue')
            ->groupBy('seller_id')
            ->with('seller:id,name')
            ->orderByDesc('revenue')
            ->get()
            ->map(fn ($r) => ['seller' => $r->seller?->name, 'orders' => (int) $r->orders, 'revenue' => round((float) $r->revenue, 2)]);

        return response()->json([
            'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'revenue_by_channel' => [
                'web' => $revenueByChannel['web'] ?? ['orders' => 0, 'revenue' => 0],
                'tienda' => $revenueByChannel['tienda'] ?? ['orders' => 0, 'revenue' => 0],
            ],
            'accounting' => [
                'purchases_total' => $purchasesTotal,
                'purchases_count' => (clone $purchases)->count(),
                'igv_purchases' => $purchasesTax,
                'igv_sales' => $salesIgv,
                // IGV de ventas menos crédito fiscal de compras (referencial).
                'igv_payable' => round($salesIgv - $purchasesTax, 2),
                'net_sales_with_cost' => $productSalesNet,
                'cost_of_sales' => $costOfSales,
                'gross_margin' => round($productSalesNet - $costOfSales, 2),
                'gross_margin_percent' => $productSalesNet > 0 ? round(($productSalesNet - $costOfSales) / $productSalesNet * 100, 1) : null,
                'inventory_value' => round((float) ProductVariant::whereNotNull('cost')->where('stock', '>', 0)->sum(DB::raw('stock * cost')), 2),
            ],
            'sales_by_seller' => $salesBySeller,
            ...$summary,
            'previous' => $previous,
            'attention' => $this->attention(),
            'orders_by_status' => collect(OrderStatus::values())->mapWithKeys(fn ($s) => [$s => (int) ($byStatus[$s] ?? 0)]),
            'new_customers' => User::where('role', Role::Cliente)->whereBetween('created_at', [$from, $to])->count(),
            'sales_by_day' => $salesByDay,
            'top_products' => $topProducts,
            'low_stock' => $lowStock,
        ]);
    }

    /**
     * Ingresos, ventas pagadas y ticket promedio de un rango, en una sola consulta.
     *
     * @param  list<string>  $paidStatuses
     * @return array{revenue: float, paid_orders: int, average_ticket: float}
     */
    private function paidSummary(Carbon $from, Carbon $to, array $paidStatuses): array
    {
        $row = Order::whereBetween('created_at', [$from, $to])
            ->whereIn('status', $paidStatuses)
            ->selectRaw('COUNT(*) as orders, COALESCE(SUM(total), 0) as revenue')
            ->first();

        $count = (int) $row->orders;
        $revenue = round((float) $row->revenue, 2);

        return [
            'revenue' => $revenue,
            'paid_orders' => $count,
            'average_ticket' => $count ? round($revenue / $count, 2) : 0,
        ];
    }

    /**
     * Tareas pendientes del negocio, sin importar el período elegido.
     *
     * @return array{pending_orders: int, payments_to_verify: int, low_stock: int, out_of_stock: int}
     */
    private function attention(): array
    {
        $pending = Order::where('status', OrderStatus::Pendiente);

        return [
            'pending_orders' => (clone $pending)->count(),
            // Pagos con Yape, Plin o transferencia que ya enviaron su código y esperan confirmación.
            'payments_to_verify' => (clone $pending)
                ->whereHas('latestPayment', fn ($payment) => $payment->whereNotNull('reference'))
                ->count(),
            'low_stock' => ProductVariant::whereBetween('stock', [1, 5])->count(),
            'out_of_stock' => ProductVariant::where('stock', '<=', 0)->count(),
        ];
    }
}
