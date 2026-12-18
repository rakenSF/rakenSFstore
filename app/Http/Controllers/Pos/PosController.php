<?php

namespace App\Http\Controllers\Pos;

use App\Enums\OrderChannel;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminListRequest;
use App\Http\Requests\Pos\PosSaleRequest;
use App\Http\Resources\OrderResource;
use App\Models\Category;
use App\Models\Order;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Services\PosService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** Caja de la tienda física. La usan vendedores y administradores. */
class PosController extends Controller
{
    /** Búsqueda rápida por nombre, marca o SKU. Muestra precio y stock (nunca el costo). */
    public function products(AdminListRequest $request): JsonResponse
    {
        // Cada palabra debe aparecer en el nombre, la marca, la variante o el SKU ("ugreen 65w").
        $words = array_filter(preg_split('/\s+/', trim((string) $request->validated('q'))));

        $variants = ProductVariant::query()
            ->with(['product.images', 'product.brand', 'product.category'])
            ->whereHas('product', fn ($p) => $p->where('active', true))
            ->matchingWords($words)
            ->when($request->validated('category_id'), function ($q, $categoryId) {
                // Una categoría principal incluye sus subcategorías.
                $ids = Category::find($categoryId)?->descendantIds() ?? [0];
                $q->whereHas('product', fn ($p) => $p->whereIn('category_id', $ids));
            })
            ->orderByDesc('stock')
            ->limit($request->perPage(30))
            ->get();

        return response()->json([
            'data' => $variants->map(fn (ProductVariant $v) => [
                'id' => $v->id,
                'sku' => $v->sku,
                'name' => $v->name,
                'price' => (float) $v->price,
                'stock' => $v->stock,
                'product' => [
                    'name' => $v->product->name,
                    'slug' => $v->product->slug,
                    'brand' => $v->product->brand?->name,
                    'category' => $v->product->category?->slug,
                    'image' => $v->product->images->first()?->url(),
                ],
            ]),
            'payment_methods' => collect(config('store.pos_payment_methods'))
                ->map(fn ($label, $key) => ['key' => $key, 'label' => $label])
                ->values(),
        ]);
    }

    public function store(PosSaleRequest $request, PosService $pos): JsonResponse
    {
        $order = $pos->sell($request->user(), $request->validated());

        return (new OrderResource($this->loadFull($order)))->response()->setStatusCode(201);
    }

    /**
     * Ventas en tienda del rango (por defecto, hoy) con el cuadre por medio de pago.
     * El vendedor solo ve sus propias ventas; el administrador ve todas (o filtra por vendedor).
     */
    public function index(AdminListRequest $request): JsonResponse
    {
        $user = $request->user();
        $from = Carbon::parse($request->validated('from') ?? now())->startOfDay();
        $to = Carbon::parse($request->validated('to') ?? now())->endOfDay();

        $query = Order::query()
            ->where('channel', OrderChannel::Tienda)
            ->whereBetween('created_at', [$from, $to])
            ->when(! $user->isAdmin(), fn ($q) => $q->where('seller_id', $user->id))
            ->when($user->isAdmin() && $request->validated('seller_id'), fn ($q) => $q->where('seller_id', $request->validated('seller_id')));

        $valid = (clone $query)->where('status', '!=', 'cancelado');

        $byMethod = Payment::query()
            ->whereIn('order_id', (clone $valid)->select('id'))
            ->selectRaw('method, COUNT(*) as count, SUM(amount) as total')
            ->groupBy('method')
            ->get()
            ->map(fn ($row) => [
                'method' => $row->method,
                'label' => config("store.pos_payment_methods.{$row->method}", $row->method),
                'count' => (int) $row->count,
                'total' => round((float) $row->total, 2),
            ]);

        $orders = $query->with(['items', 'latestPayment', 'document', 'seller'])->latest('id')->paginate($request->perPage(30));

        return response()->json([
            'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'summary' => [
                'count' => (clone $valid)->count(),
                'total' => round((float) (clone $valid)->sum('total'), 2),
                'by_method' => $byMethod,
            ],
            'data' => OrderResource::collection($orders->items()),
            'meta' => [
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'total' => $orders->total(),
            ],
        ]);
    }

    public function show(Request $request, Order $order): OrderResource
    {
        $user = $request->user();
        abort_unless($order->channel === OrderChannel::Tienda && ($user->isAdmin() || $order->seller_id === $user->id), 404);

        return new OrderResource($this->loadFull($order));
    }

    private function loadFull(Order $order): Order
    {
        return $order->load(['items', 'latestPayment', 'document', 'seller']);
    }
}
