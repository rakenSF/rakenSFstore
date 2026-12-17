<?php

namespace Database\Seeders;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CatalogSeeder extends Seeder
{
    /** categoría padre => [subcategoría => [productos]] */
    private const CATALOG = [
        'Tecnología' => [
            'Laptops' => ['Laptop Ultradelgada 14"', 'Laptop Gamer 16"', 'Laptop Oficina 15"'],
            'Celulares' => ['Smartphone Pro 256GB', 'Smartphone Lite 128GB', 'Smartphone Plegable'],
            'Audio' => ['Audífonos Inalámbricos', 'Parlante Bluetooth', 'Barra de Sonido'],
        ],
        'Hogar' => [
            'Cocina' => ['Licuadora 1.5 L', 'Freidora de Aire 4 L', 'Cafetera Espresso'],
            'Decoración' => ['Lámpara de Pie', 'Juego de Cojines', 'Espejo Redondo'],
        ],
        'Moda' => [
            'Hombre' => ['Polo Algodón Pima', 'Casaca Impermeable', 'Zapatillas Urbanas'],
            'Mujer' => ['Blusa de Lino', 'Vestido Casual', 'Bolso de Cuero'],
        ],
    ];

    private const BRANDS = ['Andina', 'Nova', 'Inka Tech', 'Pacífico', 'Qhapaq'];

    public function run(): void
    {
        $brands = collect(self::BRANDS)->map(fn ($name) => Brand::firstOrCreate(['name' => $name]));

        foreach (self::CATALOG as $parentName => $children) {
            $parent = Category::firstOrCreate(
                ['slug' => Str::slug($parentName)],
                ['name' => $parentName],
            );

            foreach ($children as $childName => $products) {
                $child = Category::firstOrCreate(
                    ['slug' => Str::slug($childName)],
                    ['name' => $childName, 'parent_id' => $parent->id],
                );

                foreach ($products as $productName) {
                    $this->createProduct($productName, $child, $brands->random());
                }
            }
        }
    }

    private function createProduct(string $name, Category $category, Brand $brand): void
    {
        $slug = Str::slug($name);
        if (Product::where('slug', $slug)->exists()) {
            return;
        }

        $product = Product::create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'name' => $name,
            'slug' => $slug,
            'description' => fake()->paragraphs(2, true),
            'active' => true,
        ]);

        $basePrice = fake()->randomFloat(2, 29, 2500);
        $options = fake()->randomElement([['Estándar'], ['S', 'M', 'L'], ['Negro', 'Blanco']]);

        foreach ($options as $i => $option) {
            $product->variants()->create([
                'name' => $option,
                'sku' => Str::upper(Str::substr($slug, 0, 10)).'-'.($i + 1).'-'.Str::upper(Str::random(4)),
                'price' => round($basePrice * (1 + $i * 0.05), 2),
                'stock' => fake()->numberBetween(0, 40),
                'weight' => fake()->randomFloat(3, 0.2, 4),
            ]);
        }

        // Imágenes de ejemplo (URL externa); las subidas desde el admin van a storage/app/public.
        foreach (range(1, 2) as $n) {
            $product->images()->create([
                'path' => "https://picsum.photos/seed/{$slug}-{$n}/800/800",
                'position' => $n - 1,
            ]);
        }
    }
}
