<?php

namespace Tests\Feature;

use App\Models\Banner;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BannerTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->admin = User::factory()->admin()->create();
    }

    /** PNG mínimo con las medidas indicadas (solo cabecera; basta para validar dimensiones sin GD). */
    private function png(int $width, int $height, string $name = 'banner.png'): UploadedFile
    {
        $header = pack('NNCCCCC', $width, $height, 8, 2, 0, 0, 0);
        $bytes = "\x89PNG\r\n\x1a\n"
            .pack('N', 13).'IHDR'.$header.pack('N', crc32('IHDR'.$header))
            .pack('N', 0).'IEND'.pack('N', crc32('IEND'));

        return UploadedFile::fake()->createWithContent($name, $bytes);
    }

    public function test_admin_uploads_banners_only_with_the_exact_size_of_their_placement(): void
    {
        $this->actingAs($this->admin);

        $this->post('/api/admin/banners', [
            'placement' => 'hero',
            'title' => 'Cámaras',
            'image' => $this->png(1536, 235),
        ], ['Accept' => 'application/json'])
            ->assertJsonValidationErrors('image');

        $response = $this->post('/api/admin/banners', [
            'placement' => 'hero',
            'title' => 'Cámaras',
            'link' => '/catalogo?category=camaras-y-seguridad',
            'image' => $this->png(1920, 600),
            'image_mobile' => $this->png(960, 300, 'movil.png'),
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('placement', 'hero')
            ->assertJsonPath('width', 1920);

        $banner = Banner::findOrFail($response->json('id'));
        Storage::disk('public')->assertExists([$banner->image_path, $banner->image_mobile_path]);

        $this->post('/api/admin/banners', [
            'placement' => 'strip',
            'title' => 'UGREEN',
            'image' => $this->png(1536, 235),
        ], ['Accept' => 'application/json'])->assertCreated();
    }

    public function test_storefront_only_shows_active_banners_within_their_dates_in_order(): void
    {
        $second = Banner::factory()->create(['title' => 'Segundo', 'position' => 2]);
        $first = Banner::factory()->create(['title' => 'Primero', 'position' => 1]);
        Banner::factory()->inactive()->create();
        Banner::factory()->create(['ends_at' => now()->subDay()]);
        Banner::factory()->create(['starts_at' => now()->addDay()]);
        Banner::factory()->strip()->create();

        $this->getJson('/api/banners?placement=hero')
            ->assertOk()
            ->assertJsonCount(2)
            ->assertJsonPath('0.id', $first->id)
            ->assertJsonPath('1.id', $second->id);

        $this->getJson('/api/banners')->assertOk()->assertJsonCount(3);
    }

    public function test_admin_replaces_image_reorders_and_deletes_removing_files(): void
    {
        $this->actingAs($this->admin);
        $id = $this->post('/api/admin/banners', [
            'placement' => 'strip', 'title' => 'UGREEN', 'image' => $this->png(1536, 235),
        ], ['Accept' => 'application/json'])->json('id');
        $other = Banner::factory()->strip()->create(['position' => 5]);
        $oldPath = Banner::find($id)->image_path;

        $this->post("/api/admin/banners/{$id}", [
            'title' => 'UGREEN 2027',
            'active' => 0,
            'image' => $this->png(1536, 235, 'nuevo.png'),
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('title', 'UGREEN 2027')
            ->assertJsonPath('active', false);

        Storage::disk('public')->assertMissing($oldPath);

        $this->patchJson('/api/admin/banners/reorder', ['ids' => [$other->id, $id]])->assertOk();
        $this->assertSame(1, Banner::find($id)->position);

        $newPath = Banner::find($id)->image_path;
        $this->deleteJson("/api/admin/banners/{$id}")->assertNoContent();
        Storage::disk('public')->assertMissing($newPath);
    }

    public function test_uploaded_files_are_removed_when_the_banner_cannot_be_saved(): void
    {
        Banner::saving(fn () => throw new \RuntimeException('Base de datos no disponible'));
        $this->withoutExceptionHandling();

        try {
            $this->actingAs($this->admin)->post('/api/admin/banners', [
                'placement' => 'strip', 'title' => 'UGREEN', 'image' => $this->png(1536, 235),
            ], ['Accept' => 'application/json']);
            $this->fail('Se esperaba un error al guardar.');
        } catch (\RuntimeException) {
            $this->assertSame([], Storage::disk('public')->allFiles('banners'));
        }
    }

    public function test_admin_sets_replaces_and_removes_category_tile_images(): void
    {
        $category = Category::factory()->create();
        $this->actingAs($this->admin);

        $this->post("/api/admin/categories/{$category->id}/image", ['image' => $this->png(300, 300)], ['Accept' => 'application/json'])
            ->assertJsonValidationErrors('image');

        $first = $this->post("/api/admin/categories/{$category->id}/image", ['image' => $this->png(400, 400)], ['Accept' => 'application/json'])
            ->assertOk()
            ->json('image');
        $firstPath = $category->fresh()->image_path;
        Storage::disk('public')->assertExists($firstPath);
        $this->assertNotNull($first);

        $this->post("/api/admin/categories/{$category->id}/image", ['image' => $this->png(400, 400, 'otra.png')], ['Accept' => 'application/json'])->assertOk();
        Storage::disk('public')->assertMissing($firstPath);

        $this->getJson('/api/categories')->assertOk()->assertJsonPath('0.image', fn ($url) => str_contains((string) $url, '/storage/categories/'));

        $this->deleteJson("/api/admin/categories/{$category->id}/image")->assertOk()->assertJsonPath('image', null);
        $this->assertSame([], Storage::disk('public')->allFiles('categories'));
    }

    public function test_only_admins_manage_banners(): void
    {
        $this->actingAs(User::factory()->create())->getJson('/api/admin/banners')->assertForbidden();
        $category = Category::factory()->create();
        $this->postJson("/api/admin/categories/{$category->id}/image")->assertForbidden();
    }
}
