<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductSpec;
use App\Models\ProductVariant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class CatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_lists_only_active_products_with_pagination(): void
    {
        Product::factory()->count(3)->withVariants()->create();
        Product::factory()->inactive()->withVariants()->create();

        $this->getJson('/api/products?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonStructure(['data' => [['id', 'name', 'slug', 'min_price', 'total_stock', 'image']], 'links', 'meta']);
    }

    public function test_filters_by_parent_category_search_and_price(): void
    {
        $parent = Category::factory()->create(['slug' => 'tecnologia']);
        $child = Category::factory()->create(['parent_id' => $parent->id]);

        $laptop = Product::factory()->create(['category_id' => $child->id, 'name' => 'Laptop Gamer']);
        ProductVariant::factory()->for($laptop)->create(['price' => 3000]);

        $other = Product::factory()->create(['name' => 'Licuadora']);
        ProductVariant::factory()->for($other)->create(['price' => 150]);

        $this->getJson('/api/products?category=tecnologia')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $laptop->id);

        $this->getJson('/api/products?q=licua')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $other->id);

        $this->getJson('/api/products?min_price=1000')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $laptop->id);

        $this->getJson('/api/products?sort=price_asc')
            ->assertOk()->assertJsonPath('data.0.id', $other->id);
    }

    public function test_show_by_slug_and_hides_inactive(): void
    {
        $product = Product::factory()->withVariants(2)->create(['slug' => 'polo-azul']);
        Product::factory()->inactive()->withVariants()->create(['slug' => 'oculto']);

        $this->getJson('/api/products/polo-azul')
            ->assertOk()
            ->assertJsonPath('id', $product->id)
            ->assertJsonCount(2, 'variants');

        $this->getJson('/api/products/oculto')->assertNotFound();
    }

    public function test_filters_by_several_brands_specs_and_offers(): void
    {
        [$ezviz, $xiaomi, $tplink] = Brand::factory()->count(3)->create();

        $camera2k = Product::factory()->for($ezviz)->create();
        ProductVariant::factory()->for($camera2k)->create(['price' => 179, 'compare_price' => 209]);
        ProductSpec::factory()->for($camera2k)->create(['name' => 'Resolución', 'value' => '2K']);

        $camera1080 = Product::factory()->for($xiaomi)->create();
        ProductVariant::factory()->for($camera1080)->create(['price' => 149, 'compare_price' => null]);
        ProductSpec::factory()->for($camera1080)->create(['name' => 'Resolución', 'value' => '1080p']);

        $router = Product::factory()->for($tplink)->create();
        ProductVariant::factory()->for($router)->create(['price' => 199]);

        $this->getJson("/api/products?brands[]={$ezviz->id}&brands[]={$xiaomi->id}")
            ->assertOk()->assertJsonCount(2, 'data');

        $this->getJson('/api/products?'.http_build_query(['specs' => ['Resolución' => ['2K']]]))
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $camera2k->id);

        $this->getJson('/api/products?on_sale=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.compare_price', 209)
            ->assertJsonPath('data.0.discount_percent', 14);
    }

    public function test_facets_count_brands_and_specs_for_the_category(): void
    {
        $category = Category::factory()->create(['slug' => 'camaras']);
        $brand = Brand::factory()->create(['name' => 'EZVIZ']);

        foreach (['2K', '1080p', '2K'] as $resolution) {
            $product = Product::factory()->for($category)->for($brand)->create();
            ProductVariant::factory()->for($product)->create(['price' => 100]);
            ProductSpec::factory()->for($product)->create(['name' => 'Resolución', 'value' => $resolution]);
        }

        // Otra categoría: no debe contarse.
        ProductVariant::factory()->for(Product::factory()->for($brand))->create();

        $this->getJson('/api/products/facets?category=camaras')
            ->assertOk()
            ->assertJsonPath('brands.0.name', 'EZVIZ')
            ->assertJsonPath('brands.0.count', 3)
            ->assertJsonPath('specs.0.name', 'Resolución')
            ->assertJsonCount(2, 'specs.0.values')
            ->assertJsonPath('price.min', 100);
    }

    public function test_facets_are_cached_until_the_catalog_changes(): void
    {
        // Como en producción: la caché serializa lo que guarda (solo admite datos simples).
        config(['cache.stores.array.serialize' => true]);
        Cache::purge('array');

        $category = Category::factory()->create(['slug' => 'camaras']);
        $product = Product::factory()->for($category)->for(Brand::factory()->create(['name' => 'EZVIZ']))->create();
        $variant = ProductVariant::factory()->for($product)->create(['price' => 100]);
        ProductSpec::factory()->for($product)->create(['name' => 'Tipo', 'value' => 'Interior']);
        $other = Product::factory()->for($category)->for($product->brand)->create();
        ProductVariant::factory()->for($other)->create(['price' => 80]);
        ProductSpec::factory()->for($other)->create(['name' => 'Tipo', 'value' => 'Exterior']);

        $this->getJson('/api/products/facets?category=camaras')->assertJsonPath('price.max', 100);
        $this->getJson('/api/products/facets?category=camaras')
            ->assertJsonPath('specs.0.values.0.value', 'Exterior')
            ->assertJsonPath('brands.0.count', 2);

        // El stock cambia con cada venta y no invalida la caché; el precio sí.
        $variant->update(['stock' => 1]);
        $this->getJson('/api/products/facets?category=camaras')->assertJsonPath('price.max', 100);

        $variant->update(['price' => 150]);
        $this->getJson('/api/products/facets?category=camaras')->assertJsonPath('price.max', 150);

        ProductVariant::factory()->for(Product::factory()->for($category)->for(Brand::factory()->create(['name' => 'Imou'])))->create();
        $this->getJson('/api/products/facets?category=camaras')->assertJsonCount(2, 'brands');
    }

    public function test_listing_sends_only_the_cover_image(): void
    {
        $product = Product::factory()->create();
        ProductVariant::factory()->for($product)->create();
        $product->images()->createMany([
            ['path' => 'products/b.jpg', 'position' => 2],
            ['path' => 'products/a.jpg', 'position' => 1],
        ]);

        $this->getJson('/api/products')
            ->assertOk()
            ->assertJsonPath('data.0.image', fn (string $url) => str_ends_with($url, 'products/a.jpg'))
            ->assertJsonMissingPath('data.0.images');
    }

    public function test_newsletter_subscription_is_idempotent(): void
    {
        $this->postJson('/api/newsletter', ['email' => 'Cliente@Correo.com'])->assertOk();
        $this->postJson('/api/newsletter', ['email' => 'cliente@correo.com'])->assertOk();
        $this->postJson('/api/newsletter', ['email' => 'no-es-correo'])->assertJsonValidationErrors('email');

        $this->assertDatabaseCount('newsletter_subscribers', 1);
    }

    public function test_categories_are_returned_as_tree(): void
    {
        $parent = Category::factory()->create();
        Category::factory()->count(2)->create(['parent_id' => $parent->id]);

        $this->getJson('/api/categories')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonCount(2, '0.children');
    }
}
