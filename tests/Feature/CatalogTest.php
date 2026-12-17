<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
