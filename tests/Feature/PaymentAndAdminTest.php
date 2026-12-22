<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PaymentAndAdminTest extends TestCase
{
    use RefreshDatabase;

    private User $client;

    private User $admin;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.payments.webhook_secret' => 'test-secret']);

        $this->client = User::factory()->create();
        $this->admin = User::factory()->admin()->create();
        $this->variant = ProductVariant::factory()->for(Product::factory())->create(['price' => 50, 'stock' => 10]);
    }

    private function placeOrder(int $qty = 2): Order
    {
        $address = Address::factory()->for($this->client)->create(['department' => 'Lima']);
        $this->actingAs($this->client)->postJson('/api/cart/items', ['variant_id' => $this->variant->id, 'quantity' => $qty]);
        $id = $this->postJson('/api/orders', ['address_id' => $address->id, 'payment_method' => 'simulado'])->json('id');

        return Order::findOrFail($id);
    }

    private function signedWebhook(array $payload, string $secret = 'test-secret')
    {
        $body = json_encode($payload);

        return $this->call('POST', '/api/webhooks/payments/simulado', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_SIGNATURE' => hash_hmac('sha256', $body, $secret),
        ], $body);
    }

    public function test_webhook_requires_valid_signature_and_is_idempotent(): void
    {
        $order = $this->placeOrder();
        $payment = $order->payments()->first();
        $payment->update(['transaction_id' => 'TX-1']);

        $this->signedWebhook(['transaction_id' => 'TX-1', 'status' => 'aprobado'], 'otro')->assertUnauthorized();
        $this->assertSame('pendiente', $order->fresh()->status->value);

        $this->signedWebhook(['transaction_id' => 'TX-1', 'status' => 'aprobado'])->assertOk();
        $this->signedWebhook(['transaction_id' => 'TX-1', 'status' => 'aprobado'])->assertOk();

        $this->assertSame('pagado', $order->fresh()->status->value);
        $this->assertSame('aprobado', $payment->fresh()->status->value);
    }

    public function test_admin_status_transitions_and_cancel_restores_stock(): void
    {
        $order = $this->placeOrder(3);
        $this->assertSame(7, $this->variant->fresh()->stock);
        $this->actingAs($this->admin);

        $this->patchJson("/api/admin/orders/{$order->id}/status", ['status' => 'enviado'])
            ->assertUnprocessable(); // pendiente -> enviado no está permitido

        $this->patchJson("/api/admin/orders/{$order->id}/status", ['status' => 'pagado'])->assertOk()
            ->assertJsonPath('payment.status', 'aprobado');
        $this->patchJson("/api/admin/orders/{$order->id}/status", ['status' => 'preparando'])->assertOk();
        $this->patchJson("/api/admin/orders/{$order->id}/status", ['status' => 'cancelado'])->assertOk()
            ->assertJsonPath('payment.status', 'reembolsado');

        $this->assertSame(10, $this->variant->fresh()->stock);
    }

    public function test_reviews_require_purchase_and_start_unapproved(): void
    {
        $productId = $this->variant->product_id;

        $this->actingAs($this->client)
            ->postJson('/api/reviews', ['product_id' => $productId, 'rating' => 5])
            ->assertJsonValidationErrors('product_id');

        $order = $this->placeOrder();
        $this->actingAs($this->client)->postJson("/api/orders/{$order->id}/pay")->assertOk();

        $reviewId = $this->postJson('/api/reviews', ['product_id' => $productId, 'rating' => 4, 'comment' => 'Bueno'])
            ->assertCreated()->assertJsonPath('approved', false)->json('id');

        $this->postJson('/api/reviews', ['product_id' => $productId, 'rating' => 1])
            ->assertJsonValidationErrors('product_id'); // una reseña por producto

        $slug = $this->variant->product->slug;
        $this->getJson("/api/products/{$slug}")->assertJsonCount(0, 'reviews');

        $this->actingAs($this->admin)->patchJson("/api/admin/reviews/{$reviewId}", ['approved' => true])->assertOk();
        $this->getJson("/api/products/{$slug}")->assertJsonCount(1, 'reviews')->assertJsonPath('rating', 4);
    }

    public function test_admin_product_crud_with_variants_and_images(): void
    {
        Storage::fake('public');
        $category = Category::factory()->create();
        $this->actingAs($this->admin);

        $id = $this->postJson('/api/admin/products', [
            'category_id' => $category->id,
            'name' => 'Polo Básico',
            'variants' => [
                ['sku' => 'POLO-S', 'price' => 39.9, 'stock' => 10],
                ['sku' => 'POLO-M', 'price' => 39.9, 'stock' => 5],
            ],
        ])->assertCreated()->assertJsonPath('slug', 'polo-basico')->assertJsonCount(2, 'variants')->json('id');

        $this->postJson("/api/admin/products/{$id}/images", [
            'images' => [UploadedFile::fake()->image('a.jpg'), UploadedFile::fake()->image('b.png')],
        ])->assertCreated()->assertJsonCount(2);

        $this->postJson("/api/admin/products/{$id}/images", [
            'images' => [UploadedFile::fake()->create('x.svg', 10, 'image/svg+xml')],
        ])->assertUnprocessable();

        $this->putJson("/api/admin/products/{$id}", ['active' => false])->assertOk()->assertJsonPath('active', false);
        $this->deleteJson("/api/admin/products/{$id}")->assertNoContent();
    }

    public function test_admin_creates_a_product_with_price_cost_and_initial_stock_in_one_step(): void
    {
        $category = Category::factory()->create();

        $variantId = $this->actingAs($this->admin)->postJson('/api/admin/products', [
            'category_id' => $category->id,
            'name' => 'Cámara Nueva',
            'variants' => [['sku' => 'CAM-NUEVA', 'price' => 199, 'compare_price' => 249, 'cost' => 120.5, 'stock' => 8]],
        ])->assertCreated()->json('variants.0.id');

        $variant = ProductVariant::findOrFail($variantId);
        $this->assertSame(8, $variant->stock);
        $this->assertEquals(120.5, $variant->cost);
        // El stock inicial queda en el kardex.
        $this->assertDatabaseHas('stock_movements', ['variant_id' => $variantId, 'quantity' => 8]);
    }

    public function test_admin_chooses_the_cover_image_by_reordering(): void
    {
        $product = $this->variant->product;
        $first = $product->images()->create(['path' => 'https://example.com/1.jpg', 'position' => 0]);
        $second = $product->images()->create(['path' => 'https://example.com/2.jpg', 'position' => 1]);
        $other = Product::factory()->create()->images()->create(['path' => 'https://example.com/x.jpg', 'position' => 0]);

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/products/{$product->id}/images/order", ['ids' => [$second->id, $first->id]])
            ->assertOk()
            ->assertJsonPath('0.id', $second->id);

        $this->getJson("/api/products/{$product->slug}")->assertJsonPath('images.0.id', $second->id);

        $this->patchJson("/api/admin/products/{$product->id}/images/order", ['ids' => [$second->id, $other->id]])
            ->assertJsonValidationErrors('ids');
    }

    public function test_product_with_sales_cannot_be_deleted(): void
    {
        $this->placeOrder();

        $this->actingAs($this->admin)
            ->deleteJson("/api/admin/products/{$this->variant->product_id}")
            ->assertStatus(409);
    }

    public function test_reports_summarize_paid_orders(): void
    {
        $order = $this->placeOrder(2);
        $this->actingAs($this->client)->postJson("/api/orders/{$order->id}/pay")->assertOk();

        $this->actingAs($this->admin)->getJson('/api/admin/reports')
            ->assertOk()
            // 2 × S/ 50 + S/ 10 de envío en Lima.
            ->assertJsonPath('revenue', 110)
            ->assertJsonPath('sales_by_day.0.web', 110)
            ->assertJsonPath('sales_by_day.0.tienda', 0)
            ->assertJsonPath('paid_orders', 1)
            ->assertJsonPath('orders_by_status.pagado', 1)
            ->assertJsonPath('top_products.0.units', 2)
            ->assertJsonPath('previous.revenue', 0)
            ->assertJsonPath('previous.paid_orders', 0)
            ->assertJsonPath('attention.pending_orders', 0);
    }

    public function test_reports_compare_with_the_previous_period_and_list_pending_tasks(): void
    {
        // Rango de 5 días (hoy y los 4 anteriores): el período anterior va del día -9 al -5.
        $this->travelTo(now()->subDays(7));
        $old = $this->placeOrder(1);
        $this->actingAs($this->client)->postJson("/api/orders/{$old->id}/pay")->assertOk();
        $this->travelBack();

        $this->placeOrder(1);

        $from = now()->subDays(4)->toDateString();
        $to = now()->toDateString();

        $this->actingAs($this->admin)->getJson("/api/admin/reports?from={$from}&to={$to}")
            ->assertOk()
            ->assertJsonPath('paid_orders', 0)
            // 1 × S/ 50 + S/ 10 de envío en Lima.
            ->assertJsonPath('previous.revenue', 60)
            ->assertJsonPath('previous.paid_orders', 1)
            ->assertJsonPath('attention.pending_orders', 1)
            ->assertJsonPath('attention.payments_to_verify', 0);
    }

    public function test_deactivating_a_user_revokes_tokens(): void
    {
        $this->client->createToken('spa');

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/users/{$this->client->id}/active", ['active' => false])
            ->assertOk()->assertJsonPath('active', false);

        $this->assertSame(0, $this->client->tokens()->count());

        $this->patchJson("/api/admin/users/{$this->admin->id}/active", ['active' => false])->assertUnprocessable();
    }
}
