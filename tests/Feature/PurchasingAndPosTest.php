<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Address;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PurchasingAndPosTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $seller;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->seller = User::factory()->create();
        $this->seller->role = Role::Vendedor;
        $this->seller->save();

        $this->variant = ProductVariant::factory()->for(Product::factory())->create(['price' => 118, 'stock' => 10]);
        $this->variant->cost = 50;
        $this->variant->save();
    }

    private function purchasePayload(array $overrides = []): array
    {
        return [
            'supplier_id' => Supplier::factory()->create()->id,
            'document_type' => 'factura',
            'series' => 'f001',
            'number' => '000123',
            'issue_date' => now()->toDateString(),
            'items' => [[
                'variant_id' => $this->variant->id,
                'quantity' => 10,
                'unit_cost' => 80,
                'discount_percent' => 10,
                'tax_rate' => 18,
            ]],
            ...$overrides,
        ];
    }

    public function test_purchase_computes_totals_like_odoo_raises_stock_and_average_cost(): void
    {
        $payload = $this->purchasePayload();

        $id = $this->actingAs($this->admin)->postJson('/api/admin/purchases', $payload)
            ->assertCreated()
            ->assertJsonPath('code', 'F001-000123')
            // 10 × 80 = 800 − 10 % = 720 de base; IGV 129.60; total 849.60
            ->assertJsonPath('discount_total', 80)
            ->assertJsonPath('subtotal', 720)
            ->assertJsonPath('tax_total', 129.6)
            ->assertJsonPath('total', 849.6)
            ->json('id');

        $variant = $this->variant->fresh();
        $this->assertSame(20, $variant->stock);
        // (10 × 50 + 10 × 72) / 20 = 61
        $this->assertEquals(61, (float) $variant->cost);
        $this->assertDatabaseHas('stock_movements', ['variant_id' => $variant->id, 'type' => 'compra', 'quantity' => 10, 'stock_after' => 20]);

        // La misma factura del mismo proveedor no se registra dos veces.
        $this->postJson('/api/admin/purchases', $payload)->assertJsonValidationErrors('number');

        $this->postJson("/api/admin/purchases/{$id}/void")->assertOk()->assertJsonPath('status', 'anulada');
        $this->assertSame(10, $variant->fresh()->stock);
        $this->postJson("/api/admin/purchases/{$id}/void")->assertUnprocessable();
    }

    public function test_purchase_cannot_be_voided_when_its_stock_was_already_sold(): void
    {
        $id = $this->actingAs($this->admin)->postJson('/api/admin/purchases', $this->purchasePayload())->json('id');
        $this->variant->refresh()->update(['stock' => 5]);

        $this->postJson("/api/admin/purchases/{$id}/void")->assertJsonValidationErrors('purchase');
        $this->assertSame(5, $this->variant->fresh()->stock);
    }

    public function test_seller_sells_in_store_with_cash_and_gets_correlative_documents(): void
    {
        $this->actingAs($this->seller);

        $this->postJson('/api/pos/sales', [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 2]],
            'payment_method' => 'efectivo',
            'received_amount' => 200,
            'document_type' => 'boleta',
        ])->assertJsonValidationErrors('received_amount');

        $this->postJson('/api/pos/sales', [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 2]],
            'payment_method' => 'efectivo',
            'received_amount' => 250,
            'document_type' => 'boleta',
        ])->assertCreated()
            ->assertJsonPath('channel', 'tienda')
            ->assertJsonPath('status', 'entregado')
            ->assertJsonPath('total', 236)
            ->assertJsonPath('payment.change', 14)
            ->assertJsonPath('document.code', 'B001-00000001')
            ->assertJsonPath('document.subtotal', 200)
            ->assertJsonPath('document.igv', 36);

        $this->assertSame(8, $this->variant->fresh()->stock);
        $this->assertDatabaseHas('stock_movements', ['type' => 'venta_tienda', 'quantity' => -2]);

        $this->postJson('/api/pos/sales', [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 1]],
            'payment_method' => 'yape',
            'document_type' => 'factura',
            'customer' => ['doc_number' => '123'],
        ])->assertJsonValidationErrors(['customer.doc_number', 'customer.name', 'customer.address']);

        $this->postJson('/api/pos/sales', [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 1]],
            'payment_method' => 'yape',
            'document_type' => 'factura',
            'customer' => ['doc_number' => '20123456789', 'name' => 'Empresa S.A.C.', 'address' => 'Av. Lima 1'],
        ])->assertCreated()
            ->assertJsonPath('document.code', 'F001-00000001')
            ->assertJsonPath('document.customer_doc_type', 'RUC');

        $this->getJson('/api/pos/sales')->assertOk()->assertJsonPath('summary.count', 2)->assertJsonPath('summary.total', 354);
    }

    public function test_store_product_search_filters_by_category_including_subcategories(): void
    {
        $parent = Category::factory()->create();
        $child = Category::factory()->create(['parent_id' => $parent->id]);
        $inChild = ProductVariant::factory()->for(Product::factory()->for($child))->create(['stock' => 3]);

        $this->actingAs($this->seller)
            ->getJson("/api/pos/products?category_id={$parent->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $inChild->id);
    }

    public function test_admin_can_void_a_store_sale_and_stock_returns(): void
    {
        $id = $this->actingAs($this->seller)->postJson('/api/pos/sales', [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 3]],
            'payment_method' => 'tarjeta_pos',
            'document_type' => 'boleta',
        ])->json('id');

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/orders/{$id}/status", ['status' => 'cancelado'])
            ->assertOk()
            ->assertJsonPath('status', 'cancelado');

        $this->assertSame(10, $this->variant->fresh()->stock);
        $this->assertDatabaseHas('sale_documents', ['order_id' => $id, 'status' => 'anulado']);
        $this->assertDatabaseHas('stock_movements', ['type' => 'devolucion', 'quantity' => 3]);
    }

    public function test_paid_web_order_issues_a_boleta_and_documents_are_private(): void
    {
        $client = User::factory()->create();
        $address = Address::factory()->for($client)->create(['department' => 'Lima', 'document_number' => '45678912']);

        $this->actingAs($client)->postJson('/api/cart/items', ['variant_id' => $this->variant->id, 'quantity' => 1]);
        $orderId = $this->postJson('/api/orders', ['address_id' => $address->id, 'payment_method' => 'simulado'])->json('id');

        $documentId = $this->postJson("/api/orders/{$orderId}/pay")
            ->assertOk()
            ->assertJsonPath('order.document.code', 'B001-00000001')
            ->assertJsonPath('order.document.customer_doc_number', '45678912')
            ->json('order.document.id');

        $this->getJson("/api/documents/{$documentId}")->assertOk()->assertJsonPath('company.ruc', config('store.company.ruc'));
        $this->actingAs(User::factory()->create())->getJson("/api/documents/{$documentId}")->assertNotFound();
        $this->actingAs($this->seller)->getJson("/api/documents/{$documentId}")->assertNotFound();
        $this->actingAs($this->admin)->getJson("/api/documents/{$documentId}")->assertOk();
    }

    public function test_roles_limit_access_and_cost_stays_private(): void
    {
        $this->actingAs($this->seller)->getJson('/api/admin/purchases')->assertForbidden();
        $this->actingAs($this->seller)->getJson('/api/pos/products?q=')->assertOk()->assertJsonMissingPath('data.0.cost');
        $this->actingAs(User::factory()->create())->getJson('/api/pos/products')->assertForbidden();

        $slug = $this->variant->product->slug;
        $this->getJson("/api/products/{$slug}")->assertOk()->assertJsonMissingPath('variants.0.cost');
        $this->actingAs($this->admin)->getJson("/api/admin/products/{$this->variant->product_id}")
            ->assertOk()->assertJsonPath('variants.0.cost', 50);
    }

    public function test_admin_registers_sellers_and_changes_roles(): void
    {
        $this->actingAs($this->admin);

        $id = $this->postJson('/api/admin/users', [
            'name' => 'Ana Vendedora',
            'email' => 'ana@tienda.test',
            'password' => 'Secreta123',
        ])->assertCreated()->assertJsonPath('role', 'vendedor')->assertJsonPath('is_staff', true)->json('id');

        $this->patchJson("/api/admin/users/{$id}/role", ['role' => 'cliente'])->assertOk()->assertJsonPath('role', 'cliente');
        $this->patchJson("/api/admin/users/{$id}/role", ['role' => 'super_admin'])->assertJsonValidationErrors('role');
        $this->patchJson("/api/admin/users/{$this->admin->id}/role", ['role' => 'cliente'])->assertUnprocessable();
    }
}
