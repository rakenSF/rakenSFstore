<?php

namespace Database\Seeders;

use App\Enums\StockMovementType;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Services\StockService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Catálogo inicial de la tienda: cámaras y seguridad, redes, accesorios UGREEN, tecnología,
 * estabilizadores y electrohogar. Precios y stock son de ejemplo; las fotos se suben desde el admin.
 */
class CatalogSeeder extends Seeder
{
    /** Categoría principal => [descripción, [subcategorías]] */
    private const CATEGORIES = [
        'Cámaras y Seguridad' => ['Protege lo que más te importa', ['Cámaras de interior', 'Cámaras de exterior', 'Kits de videovigilancia']],
        'Redes y Conectividad' => ['Internet rápido y estable en todo tu hogar', ['Routers', 'Repetidores y Mesh', 'Switches']],
        'Accesorios UGREEN' => ['Conecta tu mundo con calidad UGREEN', ['Cargadores', 'Cables', 'Hubs y adaptadores', 'Power banks']],
        'Tecnología' => ['Audio y accesorios para tu día a día', ['Audífonos', 'Parlantes', 'Accesorios de PC']],
        'Estabilizadores y Energía' => ['Protege tus equipos de las variaciones de voltaje', ['Estabilizadores', 'UPS', 'Supresores de picos']],
        'Electrohogar' => ['Equipa tu hogar con lo mejor', ['Planchas', 'Freidoras de aire', 'Licuadoras', 'Hervidores']],
    ];

    /**
     * [nombre, marca, subcategoría, precio, precio anterior|null, stock, specs, destacados, variantes opcionales]
     *
     * @var list<array{0: string, 1: string, 2: string, 3: float, 4: ?float, 5: int, 6: array<string, string>, 7: list<string>, 8?: list<string>}>
     */
    private const PRODUCTS = [
        // ---------- Cámaras ----------
        ['Cámara EZVIZ CB2 WiFi 2MP', 'EZVIZ', 'Cámaras de interior', 249.00, 299.00, 35,
            ['Tipo de cámara' => 'Interior', 'Resolución' => '1080p', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Almacenamiento' => 'microSD hasta 256 GB'],
            ['Resolución 1080p Full HD', 'Visión nocturna', 'Detección de movimiento', 'Audio bidireccional', 'Conexión WiFi']],
        ['Cámara EZVIZ C6N 360° 2K', 'EZVIZ', 'Cámaras de interior', 179.00, 209.00, 40,
            ['Tipo de cámara' => 'Interior', 'Resolución' => '2K', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Almacenamiento' => 'microSD hasta 256 GB'],
            ['Giro horizontal 360° y vertical 55°', 'Seguimiento inteligente de movimiento', 'Visión nocturna hasta 10 m', 'Audio bidireccional']],
        ['Cámara de Seguridad Xiaomi C200', 'Xiaomi', 'Cámaras de interior', 179.00, null, 28,
            ['Tipo de cámara' => 'Interior', 'Resolución' => '1080p', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Almacenamiento' => 'microSD hasta 256 GB'],
            ['Vista panorámica 360°', 'Detección de personas con IA', 'Compatible con Mi Home', 'Visión nocturna infrarroja']],
        ['Cámara Xiaomi C300 2K', 'Xiaomi', 'Cámaras de interior', 199.00, 229.00, 22,
            ['Tipo de cámara' => 'Interior', 'Resolución' => '2K', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Almacenamiento' => 'microSD hasta 256 GB'],
            ['Resolución 2K (3 MP)', 'Detección humana con IA', 'Modo privacidad', 'Audio bidireccional']],
        ['Cámara TP-Link Tapo C200', 'TP-Link', 'Cámaras de interior', 149.00, 169.00, 50,
            ['Tipo de cámara' => 'Interior', 'Resolución' => '1080p', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Almacenamiento' => 'microSD hasta 512 GB'],
            ['Giro 360° y vertical 114°', 'Alarma de luz y sonido', 'Modo privacidad', 'Compatible con Alexa y Google']],
        ['Cámara TP-Link Tapo C210 2K', 'TP-Link', 'Cámaras de interior', 179.00, null, 30,
            ['Tipo de cámara' => 'Interior', 'Resolución' => '2K', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Almacenamiento' => 'microSD hasta 512 GB'],
            ['Resolución 2K 3 MP', 'Seguimiento de movimiento', 'Visión nocturna hasta 9 m', 'Audio bidireccional']],
        ['Cámara IP WiFi Imou Ranger 2', 'Imou', 'Cámaras de interior', 139.00, 159.00, 25,
            ['Tipo de cámara' => 'Interior', 'Resolución' => '1080p', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Almacenamiento' => 'microSD hasta 256 GB'],
            ['Detección de personas', 'Sirena integrada', 'Giro 355°', 'Grabación en la nube o microSD']],
        ['Cámara de Seguridad Exterior EZVIZ C3TN', 'EZVIZ', 'Cámaras de exterior', 189.00, 229.00, 18,
            ['Tipo de cámara' => 'Exterior', 'Resolución' => '1080p', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Protección' => 'IP67'],
            ['Resistente al agua y polvo IP67', 'Visión nocturna hasta 30 m', 'Detección de movimiento', 'Instalación sencilla']],
        ['Cámara Exterior TP-Link Tapo C310', 'TP-Link', 'Cámaras de exterior', 219.00, null, 15,
            ['Tipo de cámara' => 'Exterior', 'Resolución' => '2K', 'Conectividad' => 'WiFi', 'Visión nocturna' => 'Sí', 'Protección' => 'IP66'],
            ['Resolución 2K 3 MP', 'Resistente a la intemperie IP66', 'Alarma de luz y sonido', 'Visión nocturna 30 m']],
        ['Cámara Hikvision Turbo HD Bullet 2MP', 'Hikvision', 'Cámaras de exterior', 149.00, null, 40,
            ['Tipo de cámara' => 'Exterior', 'Resolución' => '1080p', 'Conectividad' => 'Analógica', 'Visión nocturna' => 'Sí', 'Protección' => 'IP67'],
            ['Tecnología Turbo HD', 'Lente de 2.8 mm', 'Visión nocturna EXIR 20 m', 'Carcasa metálica IP67']],
        ['Cámara IP Hikvision Domo 4MP PoE', 'Hikvision', 'Cámaras de exterior', 289.00, 329.00, 12,
            ['Tipo de cámara' => 'Exterior', 'Resolución' => '4MP', 'Conectividad' => 'PoE', 'Visión nocturna' => 'Sí', 'Protección' => 'IP67'],
            ['Alimentación por PoE', 'Compresión H.265+', 'Antivandálica IK10', 'Visión nocturna 30 m']],
        ['Kit Hikvision 4 Cámaras 1080p + DVR', 'Hikvision', 'Kits de videovigilancia', 899.00, 1049.00, 8,
            ['Tipo de cámara' => 'Exterior', 'Resolución' => '1080p', 'Conectividad' => 'Analógica', 'Visión nocturna' => 'Sí', 'Canales' => '4 canales'],
            ['DVR de 4 canales', 'Incluye 4 cámaras y cables', 'Vista remota desde el celular', 'Disco duro de 1 TB']],

        // ---------- Redes ----------
        ['Router TP-Link Archer AX1500', 'TP-Link', 'Routers', 199.00, 229.00, 30,
            ['Estándar WiFi' => 'WiFi 6', 'Bandas' => 'Doble banda', 'Velocidad' => '1500 Mbps', 'Puertos' => '4 Gigabit'],
            ['WiFi 6 de última generación', 'Doble banda hasta 1.5 Gbps', 'Tecnología OFDMA', 'Control parental']],
        ['Router TP-Link Archer C6 AC1200', 'TP-Link', 'Routers', 139.00, null, 35,
            ['Estándar WiFi' => 'WiFi 5', 'Bandas' => 'Doble banda', 'Velocidad' => '1200 Mbps', 'Puertos' => '4 Gigabit'],
            ['Doble banda AC1200', 'MU-MIMO', '4 antenas externas', 'Puertos Gigabit']],
        ['Router Xiaomi AX3000T', 'Xiaomi', 'Routers', 189.00, 219.00, 20,
            ['Estándar WiFi' => 'WiFi 6', 'Bandas' => 'Doble banda', 'Velocidad' => '3000 Mbps', 'Puertos' => '3 Gigabit'],
            ['WiFi 6 hasta 3 Gbps', 'Compatible con malla Xiaomi', 'Procesador de 1.3 GHz', 'Configuración desde la app']],
        ['Sistema Mesh TP-Link Deco M4 (3 unidades)', 'TP-Link', 'Repetidores y Mesh', 389.00, 449.00, 14,
            ['Estándar WiFi' => 'WiFi 5', 'Bandas' => 'Doble banda', 'Velocidad' => '1200 Mbps', 'Cobertura' => 'Hasta 550 m²'],
            ['Cobertura para toda la casa', 'Una sola red WiFi', 'Configuración con la app Deco', 'Control parental']],
        ['Repetidor TP-Link RE315 AC1200', 'TP-Link', 'Repetidores y Mesh', 99.00, null, 40,
            ['Estándar WiFi' => 'WiFi 5', 'Bandas' => 'Doble banda', 'Velocidad' => '1200 Mbps', 'Cobertura' => 'Hasta 120 m²'],
            ['Elimina zonas muertas de WiFi', 'Compatible con OneMesh', 'Indicador de señal inteligente', 'Puerto Ethernet']],
        ['Switch TP-Link 8 Puertos Gigabit', 'TP-Link', 'Switches', 89.00, null, 25,
            ['Puertos' => '8 Gigabit', 'Velocidad' => '1000 Mbps'],
            ['8 puertos Gigabit', 'Plug and play', 'Carcasa metálica', 'Ahorro de energía']],

        // ---------- UGREEN ----------
        ['Cargador UGREEN Nexode 65W GaN', 'UGREEN', 'Cargadores', 159.00, 189.00, 45,
            ['Potencia' => '65W', 'Puertos' => '2 USB-C + 1 USB-A', 'Tecnología' => 'GaN'],
            ['Carga rápida hasta 65 W', 'Tecnología GaN compacta', 'Carga laptop, celular y tablet', 'Protección inteligente']],
        ['Cargador UGREEN 20W USB-C', 'UGREEN', 'Cargadores', 49.00, 59.00, 80,
            ['Potencia' => '20W', 'Puertos' => '1 USB-C', 'Tecnología' => 'PD 3.0'],
            ['Carga rápida PD 20 W', 'Compatible con iPhone y Android', 'Tamaño compacto', 'Protección contra sobrecarga']],
        ['Cargador UGREEN Nexode 100W 4 Puertos', 'UGREEN', 'Cargadores', 279.00, null, 20,
            ['Potencia' => '100W', 'Puertos' => '3 USB-C + 1 USB-A', 'Tecnología' => 'GaN'],
            ['Hasta 100 W para laptops', '4 dispositivos a la vez', 'Tecnología GaN II', 'Ideal para viajes']],
        ['Cable UGREEN USB-C a USB-C 100W 2 m', 'UGREEN', 'Cables', 39.00, null, 120,
            ['Longitud' => '2 m', 'Potencia' => '100W', 'Material' => 'Nylon trenzado'],
            ['Carga hasta 100 W', 'Transferencia de datos 480 Mbps', 'Nylon trenzado resistente', 'Chip E-Marker']],
        ['Cable UGREEN USB-C a Lightning MFi 1 m', 'UGREEN', 'Cables', 45.00, 55.00, 90,
            ['Longitud' => '1 m', 'Potencia' => '20W', 'Material' => 'Nylon trenzado'],
            ['Certificado MFi de Apple', 'Carga rápida para iPhone', 'Más de 25 000 dobleces', 'Conectores de aluminio']],
        ['Hub UGREEN USB-C 6 en 1', 'UGREEN', 'Hubs y adaptadores', 129.00, 149.00, 30,
            ['Puertos' => 'HDMI 4K, 3 USB-A, lector SD/TF', 'Material' => 'Aluminio'],
            ['HDMI 4K a 30 Hz', '3 puertos USB 3.0', 'Lector de tarjetas SD y TF', 'Carcasa de aluminio']],
        ['Adaptador UGREEN USB-C a HDMI 4K', 'UGREEN', 'Hubs y adaptadores', 59.00, null, 50,
            ['Puertos' => 'HDMI 4K', 'Material' => 'Aluminio'],
            ['Video 4K a 60 Hz', 'Plug and play', 'Compatible con Mac y Windows', 'Diseño compacto']],
        ['Power Bank UGREEN 20000 mAh 20W', 'UGREEN', 'Power banks', 119.00, 139.00, 35,
            ['Capacidad' => '20000 mAh', 'Potencia' => '20W', 'Puertos' => '2 USB-C + 1 USB-A'],
            ['Carga rápida PD 20 W', 'Hasta 4 cargas de celular', 'Pantalla LED de batería', 'Carga 3 dispositivos']],
        ['Audífonos Inalámbricos UGREEN T3', 'UGREEN', 'Audífonos', 179.00, null, 40,
            ['Tipo' => 'In-ear', 'Conectividad' => 'Bluetooth 5.3', 'Autonomía' => '24 horas'],
            ['Cancelación activa de ruido', 'Bluetooth 5.3', 'Hasta 24 h con el estuche', 'Resistentes al sudor IPX5'],
            ['Negro', 'Blanco']],

        // ---------- Tecnología ----------
        ['Audífonos Xiaomi Redmi Buds 5', 'Xiaomi', 'Audífonos', 129.00, 159.00, 30,
            ['Tipo' => 'In-ear', 'Conectividad' => 'Bluetooth 5.3', 'Autonomía' => '40 horas'],
            ['Cancelación de ruido 46 dB', 'Hasta 40 h de batería', 'Modo transparencia', 'Control táctil'],
            ['Negro', 'Blanco']],
        ['Audífonos JBL Tune 520BT', 'JBL', 'Audífonos', 199.00, 239.00, 25,
            ['Tipo' => 'Over-ear', 'Conectividad' => 'Bluetooth 5.3', 'Autonomía' => '57 horas'],
            ['Sonido JBL Pure Bass', 'Hasta 57 h de batería', 'Plegables y livianos', 'Multipunto'],
            ['Negro', 'Azul']],
        ['Parlante JBL Flip 6', 'JBL', 'Parlantes', 499.00, 549.00, 15,
            ['Conectividad' => 'Bluetooth 5.1', 'Autonomía' => '12 horas', 'Protección' => 'IP67'],
            ['Sonido potente y claro', 'Resistente al agua y polvo IP67', 'Hasta 12 h de reproducción', 'PartyBoost']],
        ['Parlante Xiaomi Sound Outdoor 30W', 'Xiaomi', 'Parlantes', 199.00, null, 20,
            ['Conectividad' => 'Bluetooth 5.4', 'Autonomía' => '12 horas', 'Protección' => 'IP67'],
            ['Potencia de 30 W', 'Resistente al agua IP67', 'Emparejamiento estéreo', 'Hasta 12 h de batería']],
        ['Mouse Inalámbrico Logitech M170', 'Logitech', 'Accesorios de PC', 39.00, null, 60,
            ['Conectividad' => 'Receptor USB', 'Autonomía' => '12 meses'],
            ['Conexión inalámbrica estable', 'Hasta 12 meses de batería', 'Diseño ambidiestro', 'Plug and play']],
        ['Teclado y Mouse Logitech MK235', 'Logitech', 'Accesorios de PC', 109.00, 129.00, 25,
            ['Conectividad' => 'Receptor USB', 'Autonomía' => '36 meses'],
            ['Combo inalámbrico', 'Teclado resistente a salpicaduras', 'Hasta 3 años de batería', 'Distribución en español']],

        // ---------- Estabilizadores y energía ----------
        ['Estabilizador Forza FVR-1012 1000VA', 'Forza', 'Estabilizadores', 99.00, null, 40,
            ['Potencia' => '1000VA', 'Tomacorrientes' => '8', 'Voltaje' => '220V'],
            ['Regulación automática de voltaje', '8 tomacorrientes', 'Protección contra sobrecargas', 'Ideal para PC y TV']],
        ['Estabilizador CDP R-AVR 1808 1800VA', 'CDP', 'Estabilizadores', 159.00, 179.00, 25,
            ['Potencia' => '1800VA', 'Tomacorrientes' => '8', 'Voltaje' => '220V'],
            ['Regulación de 4 pasos', 'Protección de línea telefónica', 'Indicadores LED', 'Para electrodomésticos y PC']],
        ['Estabilizador Forza FVR-2202 2200VA', 'Forza', 'Estabilizadores', 219.00, null, 15,
            ['Potencia' => '2200VA', 'Tomacorrientes' => '4', 'Voltaje' => '220V'],
            ['Alta capacidad 2200 VA', 'Para refrigeradoras y lavadoras', 'Retardo de encendido', 'Protección térmica']],
        ['UPS Forza NT-1012U 1000VA', 'Forza', 'UPS', 349.00, 399.00, 12,
            ['Potencia' => '1000VA', 'Tomacorrientes' => '6', 'Voltaje' => '220V'],
            ['Respaldo ante cortes de luz', 'Estabilizador integrado', 'Puerto USB de monitoreo', 'Alarma audible']],
        ['Supresor de Picos CDP 6 Tomas', 'CDP', 'Supresores de picos', 39.00, null, 70,
            ['Tomacorrientes' => '6', 'Voltaje' => '220V'],
            ['Protección contra picos de voltaje', '6 tomacorrientes', 'Interruptor con luz', 'Cable de 1.5 m']],

        // ---------- Electrohogar ----------
        ['Plancha a Vapor Philips GC1740', 'Philips', 'Planchas', 89.90, 119.00, 30,
            ['Potencia' => '2000W', 'Capacidad' => '220 ml'],
            ['Suela antiadherente', 'Vapor continuo', 'Golpe de vapor de 100 g', 'Sistema antigoteo']],
        ['Freidora de Aire Oster 4 L', 'Oster', 'Freidoras de aire', 299.00, 349.00, 20,
            ['Potencia' => '1500W', 'Capacidad' => '4 L'],
            ['Cocina sin aceite', 'Panel digital', '8 programas preestablecidos', 'Canasta antiadherente']],
        ['Freidora de Aire Philips Essential XL', 'Philips', 'Freidoras de aire', 449.00, null, 12,
            ['Potencia' => '2000W', 'Capacidad' => '6.2 L'],
            ['Tecnología Rapid Air', 'Hasta 90 % menos grasa', 'Capacidad familiar XL', 'Apta para lavavajillas']],
        ['Licuadora Oster 3 Velocidades 1.25 L', 'Oster', 'Licuadoras', 179.00, 199.00, 25,
            ['Potencia' => '600W', 'Capacidad' => '1.25 L'],
            ['Vaso de vidrio refractario', 'Cuchilla de 6 aspas', '3 velocidades + pulso', 'Sistema All-Metal Drive']],
        ['Hervidor Eléctrico Xiaomi 1.7 L', 'Xiaomi', 'Hervidores', 99.00, null, 35,
            ['Potencia' => '1800W', 'Capacidad' => '1.7 L'],
            ['Hierve en pocos minutos', 'Apagado automático', 'Interior de acero inoxidable', 'Base giratoria 360°']],
    ];

    public function run(): void
    {
        $categories = $this->seedCategories();

        foreach (self::PRODUCTS as $row) {
            $this->createProduct($row, $categories);
        }
    }

    /** @return array<string, Category> subcategoría => modelo */
    private function seedCategories(): array
    {
        $children = [];

        foreach (self::CATEGORIES as $parentName => [$description, $childNames]) {
            $parent = Category::firstOrCreate(
                ['slug' => Str::slug($parentName)],
                ['name' => $parentName, 'description' => $description],
            );

            foreach ($childNames as $childName) {
                $children[$childName] = Category::firstOrCreate(
                    ['slug' => Str::slug($childName)],
                    ['name' => $childName, 'parent_id' => $parent->id, 'description' => $description],
                );
            }
        }

        return $children;
    }

    /** @param array<string, Category> $categories */
    private function createProduct(array $row, array $categories): void
    {
        [$name, $brandName, $categoryName, $price, $comparePrice, $stock, $specs, $highlights] = $row;
        $variantNames = $row[8] ?? [null];

        $slug = Str::slug($name);
        if (Product::where('slug', $slug)->exists()) {
            return;
        }

        $product = Product::create([
            'category_id' => $categories[$categoryName]->id,
            'brand_id' => Brand::firstOrCreate(['name' => $brandName])->id,
            'name' => $name,
            'slug' => $slug,
            'description' => $this->description($name, $highlights),
            'highlights' => $highlights,
            'active' => true,
        ]);

        foreach (array_values($specs) as $position => $value) {
            $product->specs()->create(['name' => array_keys($specs)[$position], 'value' => $value, 'position' => $position]);
        }

        foreach ($variantNames as $i => $variantName) {
            $variant = $product->variants()->create([
                'name' => $variantName,
                'sku' => Str::upper(Str::substr(Str::slug($brandName, ''), 0, 4)).'-'.Str::upper(Str::random(6)).($i ? "-{$i}" : ''),
                'price' => $price,
                'compare_price' => $comparePrice,
                'stock' => 0,
                'weight' => 0.5,
            ]);

            // Costo de ejemplo (≈ 60 % del precio sin IGV); el real lo darán las compras.
            $variant->cost = round($price / 1.18 * 0.6, 4);
            $variant->save();

            app(StockService::class)->move($variant, $i === 0 ? $stock : (int) ceil($stock / 2), StockMovementType::Ajuste, null, null, 'Stock inicial');
        }
    }

    /** @param list<string> $highlights */
    private function description(string $name, array $highlights): string
    {
        $features = mb_strtolower(implode(', ', array_slice($highlights, 0, 3)));

        return "{$name}: una solución confiable para tu día a día. Destaca por {$features}. "
            .'Producto original con garantía oficial y envío a todo el Perú.';
    }
}
