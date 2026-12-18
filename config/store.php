<?php

/*
| Configuración comercial de la tienda: envíos y datos para pagos manuales.
| Todos los valores se pueden cambiar desde .env sin tocar el código.
*/

return [

    'shipping' => [
        // Tarifa fija por zona (en soles).
        'local_cost' => (float) env('SHIPPING_LOCAL_COST', 10),
        'province_cost' => (float) env('SHIPPING_PROVINCE_COST', 20),
        // Departamentos que pagan la tarifa local.
        'local_departments' => array_filter(array_map('trim', explode(',', (string) env('SHIPPING_LOCAL_DEPARTMENTS', 'Lima,Callao')))),
    ],

    // Pedidos web sin pagar: se cancelan solos pasado este plazo y su stock vuelve a la venta.
    // No se tocan los que ya enviaron un código de operación (esperan la verificación del admin).
    'pending_order_hours' => (int) env('PENDING_ORDER_HOURS', 24),

    // Duración de las sesiones (tokens de acceso), en horas.
    'session_hours' => [
        'staff' => (int) env('STAFF_SESSION_HOURS', 12),
        'customer' => (int) env('CUSTOMER_SESSION_HOURS', 24 * 30),
    ],

    // Datos de la empresa que aparecen en los comprobantes.
    'company' => [
        'ruc' => env('COMPANY_RUC', '20000000001'),
        'name' => env('COMPANY_NAME', 'SURFASE S.A.C.'),
        'trade_name' => env('COMPANY_TRADE_NAME', 'SURFASE'),
        'address' => env('COMPANY_ADDRESS', 'Av. Ejemplo 123, Lima, Perú'),
        'phone' => env('COMPANY_PHONE', '999 999 999'),
    ],

    // Comprobantes de venta (series y tasa de IGV incluida en los precios).
    'documents' => [
        'boleta_series' => env('DOCUMENT_BOLETA_SERIES', 'B001'),
        'factura_series' => env('DOCUMENT_FACTURA_SERIES', 'F001'),
        'igv_rate' => (float) env('IGV_RATE', 18),
    ],

    // Medios de pago de la caja (tienda física).
    'pos_payment_methods' => [
        'efectivo' => 'Efectivo',
        'tarjeta_pos' => 'Tarjeta (POS)',
        'yape' => 'Yape',
        'plin' => 'Plin',
        'transferencia' => 'Transferencia',
    ],

    // Banners de la portada: todas las imágenes de una ubicación tienen exactamente este tamaño.
    'banners' => [
        'hero' => ['label' => 'Carrusel principal', 'width' => 1920, 'height' => 600],
        'strip' => ['label' => 'Franja de marca', 'width' => 1536, 'height' => 235],
    ],

    // Imagen cuadrada de las tarjetas de categoría de la portada.
    'category_image' => ['width' => 400, 'height' => 400],

    // Departamentos del Perú aceptados en las direcciones de envío.
    'departments' => [
        'Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco',
        'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima', 'Loreto',
        'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali',
    ],

    // Datos que ve el cliente en cada método de pago. Las claves coinciden con PAYMENT_METHODS.
    'payment_methods' => [
        'simulado' => [
            'label' => 'Tarjeta de crédito o débito',
            'type' => 'card',
            'description' => 'Visa, Mastercard, American Express y Diners.',
        ],
        'yape' => [
            'label' => 'Yape',
            'type' => 'manual',
            'description' => 'Yapea al número indicado e ingresa el código de operación.',
            'account' => env('YAPE_NUMBER', '999 999 999'),
            'holder' => env('YAPE_HOLDER', 'SURFASE S.A.C.'),
        ],
        'plin' => [
            'label' => 'Plin',
            'type' => 'manual',
            'description' => 'Paga con Plin al número indicado e ingresa el código de operación.',
            'account' => env('PLIN_NUMBER', '999 999 999'),
            'holder' => env('PLIN_HOLDER', 'SURFASE S.A.C.'),
        ],
        'transferencia' => [
            'label' => 'Transferencia bancaria',
            'type' => 'manual',
            'description' => 'Transfiere a nuestra cuenta e ingresa el número de operación.',
            'account' => env('BANK_ACCOUNT', 'BCP Soles 000-0000000-0-00 · CCI 002-000-000000000000-00'),
            'holder' => env('BANK_HOLDER', 'SURFASE S.A.C.'),
        ],
    ],

];
