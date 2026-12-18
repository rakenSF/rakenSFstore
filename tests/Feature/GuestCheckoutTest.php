<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GuestCheckoutTest extends TestCase
{
    use RefreshDatabase;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        $this->variant = ProductVariant::factory()->for(Product::factory())->create(['price' => 100, 'stock' => 5]);
    }

    private function payload(array $overrides = []): array
    {
        return [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 2]],
            'contact' => ['name' => 'Ana Torres', 'email' => 'Ana@Correo.com', 'phone' => '987654321'],
            'address' => [
                'recipient' => 'Ana Torres',
                'document_number' => '45678912',
                'street' => 'Av. Lima 123',
                'district' => 'Miraflores',
                'province' => 'Lima',
                'department' => 'Lima',
                'phone' => '987654321',
            ],
            'payment_method' => 'simulado',
            ...$overrides,
        ];
    }

    public function test_guest_buys_without_an_account_and_pays_with_the_access_code(): void
    {
        $response = $this->postJson('/api/guest/checkout', $this->payload())
            ->assertCreated()
            ->assertJsonPath('order.status', 'pendiente')
            ->assertJsonPath('order.total', 210) // 2 × 100 + S/ 10 de envío en Lima
            ->assertJsonPath('order.customer.email', 'ana@correo.com')
            ->assertJsonPath('order.is_guest', true);

        $orderId = $response->json('order.id');
        $token = $response->json('token');
        $this->assertSame(3, $this->variant->fresh()->stock);
        $this->assertDatabaseMissing('orders', ['id' => $orderId, 'guest_token_hash' => $token]);

        $this->getJson("/api/guest/orders/{$orderId}", ['X-Guest-Token' => $token])->assertOk()->assertJsonPath('id', $orderId);
        $this->getJson("/api/guest/orders/{$orderId}", ['X-Guest-Token' => 'incorrecto'])->assertNotFound();
        // El código ya no se acepta en la URL (quedaría en los registros del servidor).
        $this->getJson("/api/guest/orders/{$orderId}?token={$token}")->assertNotFound();
        $this->getJson("/api/guest/orders/{$orderId}")->assertNotFound();

        $documentId = $this->postJson("/api/guest/orders/{$orderId}/pay", [], ['X-Guest-Token' => $token])
            ->assertOk()
            ->assertJsonPath('order.status', 'pagado')
            ->assertJsonPath('order.document.customer_doc_number', '45678912')
            ->json('order.document.id');

        $this->getJson("/api/guest/documents/{$documentId}", ['X-Guest-Token' => $token])->assertOk()->assertJsonPath('document.customer_name', 'Ana Torres');
        $this->getJson("/api/guest/documents/{$documentId}", ['X-Guest-Token' => 'otro'])->assertNotFound();
    }

    public function test_guest_can_switch_payment_method_with_the_access_code(): void
    {
        $response = $this->postJson('/api/guest/checkout', $this->payload(['payment_method' => 'yape']))->assertCreated();
        $orderId = $response->json('order.id');
        $token = $response->json('token');

        $this->patchJson("/api/guest/orders/{$orderId}/payment-method", ['payment_method' => 'plin'], ['X-Guest-Token' => 'otro'])->assertNotFound();
        $this->patchJson("/api/guest/orders/{$orderId}/payment-method", ['payment_method' => 'plin'], ['X-Guest-Token' => $token])
            ->assertOk()
            ->assertJsonPath('payment.method', 'plin');
    }

    public function test_unpaid_orders_expire_and_return_their_stock(): void
    {
        $stale = $this->postJson('/api/guest/checkout', $this->payload())->json('order.id');
        $waiting = $this->postJson('/api/guest/checkout', $this->payload(['payment_method' => 'yape']));
        $this->postJson("/api/guest/orders/{$waiting->json('order.id')}/pay", ['reference' => 'OP-99'], ['X-Guest-Token' => $waiting->json('token')])->assertOk();
        $this->assertSame(1, $this->variant->fresh()->stock);

        $this->travel(25)->hours();
        $fresh = $this->postJson('/api/guest/checkout', $this->payload(['items' => [['variant_id' => $this->variant->id, 'quantity' => 1]]]))->json('order.id');

        $this->artisan('orders:expire-pending')->assertSuccessful();

        $this->assertDatabaseHas('orders', ['id' => $stale, 'status' => 'cancelado']);
        // Ya envió su código de Yape: espera la verificación del admin.
        $this->assertDatabaseHas('orders', ['id' => $waiting->json('order.id'), 'status' => 'pendiente']);
        $this->assertDatabaseHas('orders', ['id' => $fresh, 'status' => 'pendiente']);
        $this->assertSame(2, $this->variant->fresh()->stock);
    }

    public function test_guest_must_fill_contact_address_and_invoice_data(): void
    {
        $this->postJson('/api/guest/checkout', $this->payload([
            'contact' => ['name' => '', 'email' => 'no-es-correo', 'phone' => ''],
            'billing' => ['type' => 'factura'],
        ]))->assertJsonValidationErrors(['contact.name', 'contact.email', 'contact.phone', 'billing.ruc', 'billing.name', 'billing.address']);

        $this->postJson('/api/guest/checkout', $this->payload(['items' => [['variant_id' => $this->variant->id, 'quantity' => 9]]]))
            ->assertJsonValidationErrors('items');

        $this->assertDatabaseCount('orders', 0);
    }

    public function test_guest_cart_preview_and_merge_on_login(): void
    {
        $this->postJson('/api/cart/preview', ['items' => [
            ['variant_id' => $this->variant->id, 'quantity' => 2],
            ['variant_id' => 99999, 'quantity' => 1],
        ]])
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items_count', 2)
            ->assertJsonPath('subtotal', 200);

        $user = User::factory()->create();
        $this->actingAs($user)->postJson('/api/cart/merge', ['items' => [['variant_id' => $this->variant->id, 'quantity' => 9]]])
            ->assertOk()
            ->assertJsonPath('items_count', 5); // limitado al stock disponible
    }

    public function test_guest_orders_are_not_visible_to_other_customers(): void
    {
        $orderId = $this->postJson('/api/guest/checkout', $this->payload())->json('order.id');

        $this->actingAs(User::factory()->create())->getJson("/api/orders/{$orderId}")->assertNotFound();
    }
}
