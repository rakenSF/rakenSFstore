<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cart\AddCartItemRequest;
use App\Http\Requests\Cart\UpdateCartItemRequest;
use App\Http\Resources\CartResource;
use App\Models\Cart;
use App\Models\ProductVariant;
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
        return new CartResource($cart->load(['items' => fn ($q) => $q->with('variant.product.images')->oldest()]));
    }
}
