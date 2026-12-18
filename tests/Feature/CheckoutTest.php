<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Coupon;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Address $address;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->address = Address::factory()->for($this->user)->create(['department' => 'Arequipa']);
    }

    private function variant(float $price = 100, int $stock = 10): ProductVariant
    {
        return ProductVariant::factory()->for(Product::factory())->create(['price' => $price, 'stock' => $stock]);
    }

    public function test_cart_add_merge_update_and_remove(): void
    {
        $variant = $this->variant(50, 10);
        $this->actingAs($this->user);

        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 2])->assertOk();
        $res = $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 1])
            ->assertOk()
            ->assertJsonPath('items_count', 3)
            ->assertJsonPath('subtotal', 150);

        $itemId = $res->json('items.0.id');

        $this->patchJson("/api/cart/items/{$itemId}", ['quantity' => 99])->assertUnprocessable();
        $this->patchJson("/api/cart/items/{$itemId}", ['quantity' => 4])->assertOk()->assertJsonPath('subtotal', 200);
        $this->deleteJson("/api/cart/items/{$itemId}")->assertOk()->assertJsonCount(0, 'items');
    }

    public function test_checkout_creates_order_decrements_stock_and_freezes_price(): void
    {
        $variant = $this->variant(100, 5);
        $coupon = Coupon::factory()->create(['code' => 'DESC10', 'type' => 'percent', 'discount' => 10]);
        $this->actingAs($this->user);

        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 2]);

        $res = $this->postJson('/api/orders', [
            'address_id' => $this->address->id,
            'coupon_code' => 'desc10',
            'payment_method' => 'simulado',
        ])->assertCreated()
            ->assertJsonPath('status', 'pendiente')
            ->assertJsonPath('subtotal', 200)
            ->assertJsonPath('discount', 20)
            ->assertJsonPath('shipping_cost', 20)
            ->assertJsonPath('total', 200)
            ->assertJsonPath('payment.status', 'pendiente');

        $this->assertSame(3, $variant->fresh()->stock);
        $this->assertDatabaseHas('orders', ['id' => $res->json('id'), 'coupon_id' => $coupon->id]);
        $this->assertDatabaseCount('cart_items', 0);

        // Cambiar el precio después no altera el pedido.
        $variant->update(['price' => 999]);
        $this->getJson('/api/orders/'.$res->json('id'))->assertJsonPath('items.0.unit_price', 100);
    }

    public function test_shipping_uses_local_rate_for_lima_and_province_rate_elsewhere(): void
    {
        $variant = $this->variant(100, 10);
        $lima = Address::factory()->for($this->user)->create(['department' => 'Lima']);
        $this->actingAs($this->user);

        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 1]);
        $this->postJson('/api/orders', ['address_id' => $lima->id, 'payment_method' => 'simulado'])
            ->assertCreated()
            ->assertJsonPath('shipping_cost', 10)
            ->assertJsonPath('total', 110);

        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 1]);
        $this->postJson('/api/orders', ['address_id' => $this->address->id, 'payment_method' => 'simulado'])
            ->assertCreated()
            ->assertJsonPath('shipping_cost', 20)
            ->assertJsonPath('total', 120);
    }

    public function test_manual_payment_requires_reference_and_waits_for_admin_confirmation(): void
    {
        $variant = $this->variant(100, 5);
        $this->actingAs($this->user);

        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 1]);
        $id = $this->postJson('/api/orders', ['address_id' => $this->address->id, 'payment_method' => 'yape'])
            ->assertCreated()
            ->json('id');

        $this->postJson("/api/orders/{$id}/pay")->assertJsonValidationErrors('reference');

        $this->postJson("/api/orders/{$id}/pay", ['reference' => 'OP-123456'])
            ->assertOk()
            ->assertJsonPath('payment.status', 'pendiente')
            ->assertJsonPath('payment.reference', 'OP-123456')
            ->assertJsonPath('order.status', 'pendiente');

        $admin = User::factory()->admin()->create();
        $this->actingAs($admin)
            ->patchJson("/api/admin/orders/{$id}/status", ['status' => 'pagado'])
            ->assertOk()
            ->assertJsonPath('status', 'pagado')
            ->assertJsonPath('payment.status', 'aprobado');
    }

    public function test_address_requires_peruvian_department_and_document(): void
    {
        $this->actingAs($this->user)->postJson('/api/addresses', [
            'recipient' => 'Juan Pérez',
            'document_number' => '12',
            'street' => 'Av. Principal 123',
            'district' => 'Miraflores',
            'province' => 'Lima',
            'department' => 'Narnia',
            'phone' => '987654321',
        ])->assertJsonValidationErrors(['document_number', 'department']);

        $this->postJson('/api/addresses', [
            'recipient' => 'Juan Pérez',
            'document_number' => '45678912',
            'street' => 'Av. Principal 123',
            'district' => 'Miraflores',
            'province' => 'Lima',
            'department' => 'Lima',
            'phone' => '987654321',
        ])->assertCreated()->assertJsonPath('recipient', 'Juan Pérez');
    }

    public function test_checkout_fails_without_enough_stock_and_rolls_back(): void
    {
        $ok = $this->variant(10, 10);
        $scarce = $this->variant(10, 3);
        $this->actingAs($this->user);

        $this->postJson('/api/cart/items', ['variant_id' => $ok->id, 'quantity' => 2]);
        $this->postJson('/api/cart/items', ['variant_id' => $scarce->id, 'quantity' => 3]);
        $scarce->update(['stock' => 1]); // alguien compró mientras tanto

        $this->postJson('/api/orders', ['address_id' => $this->address->id, 'payment_method' => 'simulado'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('items');

        $this->assertSame(10, $ok->fresh()->stock);
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('cart_items', 2);
    }

    public function test_cannot_use_another_users_address_or_expired_coupon(): void
    {
        $variant = $this->variant();
        $foreign = Address::factory()->create();
        Coupon::factory()->expired()->create(['code' => 'VIEJO']);
        $this->actingAs($this->user);
        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 1]);

        $this->postJson('/api/orders', ['address_id' => $foreign->id, 'payment_method' => 'simulado'])
            ->assertJsonValidationErrors('address_id');

        $this->postJson('/api/orders', ['address_id' => $this->address->id, 'coupon_code' => 'VIEJO', 'payment_method' => 'simulado'])
            ->assertJsonValidationErrors('coupon_code');
    }

    public function test_client_can_switch_payment_method_until_the_order_is_paid(): void
    {
        $variant = $this->variant(100, 5);
        $this->actingAs($this->user);

        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 1]);
        $id = $this->postJson('/api/orders', ['address_id' => $this->address->id, 'payment_method' => 'yape'])->json('id');
        $this->postJson("/api/orders/{$id}/pay", ['reference' => 'OP-1'])->assertOk();

        // Pendiente: se cambia el mismo pago y se descarta el código de operación anterior.
        $this->patchJson("/api/orders/{$id}/payment-method", ['payment_method' => 'simulado'])
            ->assertOk()
            ->assertJsonPath('payment.method', 'simulado')
            ->assertJsonPath('payment.reference', null);
        $this->assertDatabaseCount('payments', 1);

        // Rechazado: se guarda en el historial y se abre un pago nuevo con el otro medio.
        $this->postJson("/api/orders/{$id}/pay", ['simulate' => 'rechazado'])->assertJsonPath('payment.status', 'rechazado');
        $this->patchJson("/api/orders/{$id}/payment-method", ['payment_method' => 'plin'])
            ->assertOk()
            ->assertJsonPath('payment.method', 'plin')
            ->assertJsonPath('payment.status', 'pendiente');
        $this->assertDatabaseCount('payments', 2);

        $this->patchJson("/api/orders/{$id}/payment-method", ['payment_method' => 'bitcoin'])->assertJsonValidationErrors('payment_method');

        $this->patchJson("/api/orders/{$id}/payment-method", ['payment_method' => 'simulado'])->assertOk();
        $this->postJson("/api/orders/{$id}/pay")->assertJsonPath('order.status', 'pagado');
        $this->patchJson("/api/orders/{$id}/payment-method", ['payment_method' => 'yape'])->assertJsonValidationErrors('payment_method');

        $this->actingAs(User::factory()->create())
            ->patchJson("/api/orders/{$id}/payment-method", ['payment_method' => 'yape'])
            ->assertNotFound();
    }

    public function test_simulated_payment_and_client_cancel_restores_stock(): void
    {
        $variant = $this->variant(100, 5);
        $this->actingAs($this->user);

        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 2]);
        $id = $this->postJson('/api/orders', ['address_id' => $this->address->id, 'payment_method' => 'simulado'])->json('id');

        $this->postJson("/api/orders/{$id}/pay", ['simulate' => 'rechazado'])
            ->assertOk()->assertJsonPath('payment.status', 'rechazado')->assertJsonPath('order.status', 'pendiente');

        $this->postJson("/api/orders/{$id}/cancel")->assertOk()->assertJsonPath('status', 'cancelado');
        $this->assertSame(5, $variant->fresh()->stock);

        $this->postJson("/api/orders/{$id}/pay")->assertUnprocessable();
    }

    public function test_clients_cannot_see_other_orders(): void
    {
        $variant = $this->variant();
        $this->actingAs($this->user);
        $this->postJson('/api/cart/items', ['variant_id' => $variant->id, 'quantity' => 1]);
        $id = $this->postJson('/api/orders', ['address_id' => $this->address->id, 'payment_method' => 'simulado'])->json('id');

        $this->actingAs(User::factory()->create())->getJson("/api/orders/{$id}")->assertNotFound();
    }
}
