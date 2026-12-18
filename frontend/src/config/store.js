// Datos de marca y contenido editable de la tienda.
// Cambia aquí textos, enlaces y datos de contacto sin tocar los componentes.

export const STORE_NAME = 'SURFASE'
export const STORE_TAGLINE = 'Tu visión, sin límites'

export const SOCIAL_LINKS = [
  { name: 'Facebook', icon: 'facebook', url: 'https://facebook.com/' },
  { name: 'Instagram', icon: 'instagram', url: 'https://instagram.com/' },
  { name: 'TikTok', icon: 'tiktok', url: 'https://tiktok.com/' },
  { name: 'YouTube', icon: 'youtube', url: 'https://youtube.com/' },
]

// Número en formato internacional, sin "+" ni espacios (ej. 51987654321).
export const WHATSAPP_NUMBER = '51999999999'
export const WHATSAPP_MESSAGE = 'Hola, necesito ayuda con una compra.'

export const CONTACT = {
  phone: '(01) 000-0000',
  whatsapp: '+51 999 999 999',
  email: 'ventas@surfase.pe',
  address: 'Av. Ejemplo 123, Lima, Perú',
  hours: 'Lunes a sábado de 9:00 a. m. a 7:00 p. m.',
}

export const TOP_BAR = [
  { icon: 'truck', text: 'Envíos a todo el Perú' },
  { icon: 'shield', text: 'Compra segura' },
  { icon: 'headset', text: 'Atención 24/7' },
]

export const NAV_LINKS = [
  { label: 'Inicio', to: '/' },
  { label: 'Ofertas', to: '/catalogo?on_sale=1', badge: '%' },
  { label: 'Novedades', to: '/catalogo?sort=newest' },
  { label: 'Más vendidos', to: '/catalogo?sort=best_selling' },
  { label: 'Marcas', to: '/marcas' },
  { label: 'Contacto', to: '/contacto' },
]

// Diapositivas del carrusel principal. Si el producto destacado tiene foto, se muestra a la derecha.
export const HERO_SLIDES = [
  {
    title: ['Tecnología', 'para todo lo que ', 'necesitas'],
    subtitle: 'Cámaras, redes, electrohogar y mucho más, en un solo lugar.',
    cta: { label: 'Comprar ahora', to: '/catalogo' },
    icon: 'camera',
  },
  {
    title: ['Protege tu hogar', 'con cámaras ', 'inteligentes'],
    subtitle: 'Vigila lo que más quieres desde tu celular, de día y de noche.',
    cta: { label: 'Ver cámaras', to: '/catalogo?category=camaras-y-seguridad' },
    icon: 'camera',
  },
  {
    title: ['Conecta tu mundo', 'con accesorios ', 'UGREEN'],
    subtitle: 'Cargadores GaN, cables, hubs y power banks de alta calidad.',
    cta: { label: 'Ver UGREEN', to: '/catalogo?category=accesorios-ugreen' },
    icon: 'plug',
  },
]

export const HERO_FEATURES = [
  { icon: 'shield', title: 'Calidad', text: 'Garantizada' },
  { icon: 'truck', title: 'Envíos a', text: 'todo el Perú' },
  { icon: 'lock', title: 'Compra', text: 'Segura' },
]

// Banner de marca por defecto (franja verde de la portada).
// Se usa solo si no hay banners de «Franja de marca» en Panel admin → Banners.
// Las imágenes van en frontend/public/banners/ y se escriben como '/banners/archivo.png'.
export const PROMO_BANNER = {
  title: 'UGREEN',
  subtitle: 'Conecta tu mundo',
  cta: { label: 'Descubrir más', to: '/catalogo?category=accesorios-ugreen' },
  // Foto de productos que aparece al centro del banner (PNG sin fondo se ve mejor). Déjalo en '' para no mostrar nada.
  image: '/banners/banner1.png',
  // Banner completo diseñado por ti (por ejemplo en Canva, 1600 × 260 px aprox.).
  // Si lo llenas, reemplaza todo el banner (textos, botón e íconos) por esta imagen, que enlaza a cta.to.
  fullImage: '/banners/ugreen-slim-1536.jpg',
  // Versión liviana del banner completo para celulares (opcional, la mitad de ancho).
  fullImageMobile: '/banners/ugreen-slim-768.jpg',
  // Tamaño real de fullImage (ancho × alto en px), para reservar su espacio mientras carga.
  fullImageSize: [1536, 235],
  // Botón "Descubrir más" encima del banner completo (desactívalo en banners delgados).
  fullImageButton: false,
  // Otros banners listos en /banners/: ugreen-2048.jpg + ugreen-1024.jpg (alto, 2048 × 768).
  features: [
   
  ],
}

export const BENEFITS = [
  { icon: 'truck', title: 'Envíos rápidos', text: 'a todo el Perú' },
  { icon: 'shield', title: 'Compra segura', text: 'y protegida' },
  { icon: 'headset', title: 'Soporte', text: 'especializado' },
  { icon: 'card', title: 'Múltiples medios', text: 'de pago' },
]

// Rangos de precio del filtro del catálogo.
export const PRICE_RANGES = [
  { label: 'Todos', min: '', max: '' },
  { label: 'Hasta S/ 100', min: '', max: '100' },
  { label: 'S/ 100 – S/ 200', min: '100', max: '200' },
  { label: 'S/ 200 – S/ 300', min: '200', max: '300' },
  { label: 'Más de S/ 300', min: '300', max: '' },
]

// Especificaciones que NO se muestran como filtro en el catálogo (siguen visibles en la ficha del producto).
// Para volver a mostrar una, bórrala de esta lista.
export const HIDDEN_FILTERS = [
  'Longitud',
  'Potencia',
  'Capacidad',
  'Tomacorrientes',
  'Puertos',
  'Conectividad',
  'Tipo',
  'Estándar WiFi',
  'Velocidad',
  'Resolución',
]

export const SORT_OPTIONS = [
  { value: 'best_selling', label: 'Más vendidos' },
  { value: 'newest', label: 'Novedades' },
  { value: 'price_asc', label: 'Menor precio' },
  { value: 'price_desc', label: 'Mayor precio' },
  { value: 'name', label: 'Nombre (A-Z)' },
]

// Preguntas frecuentes que se muestran en la ficha de cada producto.
export const FAQ = [
  {
    q: '¿Los productos son originales y tienen garantía?',
    a: 'Sí. Todos nuestros productos son originales y cuentan con garantía oficial de la marca. Conserva tu comprobante para cualquier reclamo.',
  },
  {
    q: '¿Cuánto demora el envío?',
    a: 'En Lima y Callao entregamos en 24 a 48 horas hábiles. En provincias, de 3 a 5 días hábiles según el destino.',
  },
  {
    q: '¿Qué medios de pago aceptan?',
    a: 'Tarjetas de crédito y débito, Yape, Plin y transferencia bancaria. Los pagos por Yape, Plin o transferencia se verifican en minutos dentro del horario de atención.',
  },
  {
    q: '¿Puedo devolver un producto?',
    a: 'Tienes 7 días desde la entrega para solicitar un cambio o devolución si el producto está sin uso y en su empaque original.',
  },
]

/** Ícono representativo según el slug de la categoría (se usa cuando el producto no tiene foto). */
export function iconForCategory(slug = '') {
  const rules = [
    [/camara|kit|video|seguridad/, 'camera'],
    [/router|repetidor|mesh|switch|redes/, 'router'],
    [/cargador|cable|hub|adaptador|power|ugreen/, 'plug'],
    [/audifono|parlante|tecnologia|accesorios-de-pc/, 'headphones'],
    [/estabiliz|ups|supresor|energia/, 'bolt'],
    [/plancha|freidora|licuadora|hervidor|electrohogar/, 'appliance'],
  ]
  return rules.find(([re]) => re.test(slug))?.[1] ?? 'tag'
}
