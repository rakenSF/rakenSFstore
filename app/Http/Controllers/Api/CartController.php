<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cart\AddCartItemRequest;
use App\Http\Requests\Cart\CartItemsRequest;
use App\Http\Requests\Cart\UpdateCartItemRequest;
use App\Http\Resources\CartResource;
use App\Models\Cart;
use App\Models\ProductVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class CartController extends Controller
{
    public function show(Request $request): CartResource
    {
        return $this->resource($this->cartFor($request));
    }

    /** Agrega una variante; si ya está en el carrito suma la cantidad. */
    public function store(AddCartItemRequest $request): CartResource
    {
        $cart = $this->cartFor($request);
        $variant = ProductVariant::with('product')->findOrFail($request->validated('variant_id'));

        if (! $variant->product->active) {
            throw ValidationException::withMessages(['variant_id' => 'Este producto no está disponible.']);
        }

        $item = $cart->items()->firstOrNew(['variant_id' => $variant->id]);
        $quantity = ($item->exists ? $item->quantity : 0) + (int) $request->validated('quantity');

        $this->ensureStock($variant, $quantity);

        $item->quantity = $quantity;
        $item->save();

        return $this->resource($cart);
    }

    public function update(UpdateCartItemRequest $request, int $item): CartResource
    {
        $cart = $this->cartFor($request);
        $cartItem = $cart->items()->with('variant')->findOrFail($item);
        $quantity = (int) $request->validated('quantity');

        $this->ensureStock($cartItem->variant, $quantity);
        $cartItem->update(['quantity' => $quantity]);

        return $this->resource($cart);
    }

    public function destroy(Request $request, int $item): CartResource
    {
        $cart = $this->cartFor($request);
        $cart->items()->findOrFail($item)->delete();

        return $this->resource($cart);
    }

    public function clear(Request $request): CartResource
    {
        $cart = $this->cartFor($request);
        $cart->items()->delete();

        return $this->resource($cart);
    }

    /**
     * Carrito de invitado: el navegador guarda los productos y la API devuelve precios, stock
     * e imágenes actuales con el mismo formato que el carrito de un cliente con cuenta.
     */
    public function preview(CartItemsRequest $request): JsonResponse
    {
        $items = collect($request->validated('items'));
        $variants = ProductVariant::with(['product.coverImage', 'product.category'])
            ->whereIn('id', $items->pluck('variant_id'))
            ->get()
            ->keyBy('id');

        $lines = $items
            ->filter(fn ($item) => $variants->has($item['variant_id']))
            ->unique('variant_id')
            ->values()
            ->map(function ($item) use ($variants) {
                $variant = $variants->get($item['variant_id']);
                $product = $variant->product;
                $quantity = (int) $item['quantity'];

                return [
                    'id' => $variant->id,
                    'quantity' => $quantity,
                    'variant' => [
                        'id' => $variant->id,
                        'name' => $variant->name,
                        'sku' => $variant->sku,
                        'price' => (float) $variant->price,
                        'compare_price' => $variant->compare_price !== null ? (float) $variant->compare_price : null,
                        'stock' => $variant->stock,
                    ],
                    'product' => [
                        'id' => $product->id,
                        'name' => $product->name,
                        'slug' => $product->slug,
                        'active' => $product->active,
                        'image' => $product->coverImage?->url(),
                        'category' => $product->category?->slug,
                    ],
                    'line_total' => round((float) $variant->price * $quantity, 2),
                    'available' => $product->active && $variant->stock >= $quantity,
                ];
            });

        return response()->json([
            'id' => null,
            'items' => $lines,
            'items_count' => $lines->sum('quantity'),
            'subtotal' => round($lines->sum(fn ($l) => (int) round($l['variant']['price'] * 100) * $l['quantity']) / 100, 2),
        ]);
    }

    /** Al iniciar sesión, los productos del carrito de invitado se suman al carrito de la cuenta (hasta el stock). */
    public function merge(CartItemsRequest $request): CartResource
    {
        $cart = $this->cartFor($request);
        $variants = ProductVariant::with('product')->whereIn('id', collect($request->validated('items'))->pluck('variant_id'))->get()->keyBy('id');

        foreach ($request->validated('items') as $item) {
            $variant = $variants->get($item['variant_id']);
            if (! $variant || ! $variant->product->active || $variant->stock < 1) {
                continue;
            }

            $line = $cart->items()->firstOrNew(['variant_id' => $variant->id]);
            $line->quantity = min($variant->stock, ($line->exists ? $line->quantity : 0) + (int) $item['quantity']);
            $line->save();
        }

        return $this->resource($cart);
    }

    private function cartFor(Request $request): Cart
    {
        return Cart::firstOrCreate(['user_id' => $request->user()->id]);
    }

    private function ensureStock(ProductVariant $variant, int $quantity): void
    {
        // Validación orientativa; la definitiva (con bloqueo) ocurre al crear el pedido.
        if ($variant->stock < $quantity) {
            throw ValidationException::withMessages([
                'quantity' => "Solo quedan {$variant->stock} unidades disponibles.",
            ]);
        }
    }

    private function resource(Cart $cart): CartResource
    {
        return new CartResource($cart->load(['items' => fn ($q) => $q->with(['variant.product.coverImage', 'variant.product.category'])->oldest()]));
    }
}
