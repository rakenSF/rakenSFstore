# Tienda: Laravel API + React

Tienda en línea con API REST en Laravel 13 (autenticación con Sanctum) y frontend en React (Vite, React Router y Axios).

- **Backend**: raíz del proyecto (`app/`, `routes/api.php`, …)
- **Frontend**: carpeta [`frontend/`](frontend/)
- **Base de datos**: MySQL/MariaDB de XAMPP, base `tienda`

## Requisitos

| Herramienta | Versión | Nota |
|---|---|---|
| XAMPP | con PHP ≥ 8.3 | se usan su PHP y su MySQL |
| Composer | 2.x | |
| Node.js | ≥ 20 | para el frontend |

En `C:\xampp\php\php.ini` deben estar activas (sin `;` delante) estas extensiones:
`extension=zip`, `extension=intl`, `extension=gd`, `extension=pdo_mysql`, `extension=fileinfo`, `extension=mbstring`.

## Puesta en marcha (XAMPP)

1. **Arranca MySQL** desde el panel de XAMPP.
2. **Crea la base de datos** (en phpMyAdmin o en consola):
   ```sql
   CREATE DATABASE tienda CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. **Backend** (en la raíz del proyecto):
   ```powershell
   composer install
   copy .env.example .env        # si no existe
   php artisan key:generate
   ```
   Revisa en `.env` los valores `DB_*` (por defecto `root` sin contraseña), `ADMIN_PASSWORD` y `PAYMENT_WEBHOOK_SECRET`.
   ```powershell
   php artisan migrate --seed    # tablas + super_admin + catálogo de prueba
   php artisan storage:link      # para servir las imágenes subidas
   php artisan serve             # API en http://localhost:8000
   ```
4. **Frontend** (en otra terminal):
   ```powershell
   cd frontend
   npm install
   npm run dev                   # http://localhost:5173
   ```

Para empezar de cero con los datos de prueba: `php artisan migrate:fresh --seed` (**borra todos los datos**).

### Usuarios de prueba

| Rol | Email | Contraseña |
|---|---|---|
| super_admin | `admin@tienda.test` | la de `ADMIN_PASSWORD` en `.env` (`Admin12345` en local) |
| cliente (solo en local) | `cliente@tienda.test` | `Cliente12345` |

Cupones de ejemplo: `BIENVENIDA10` (10 %) y `DESCUENTO20` (S/ 20).

## Roles y seguridad

- Hay dos roles, guardados en la columna `users.role`: `cliente` y `super_admin`.
- **El registro público siempre crea clientes.** El campo `role` no es asignable en masa y se ignora si llega en la petición. El super_admin solo se crea con `AdminSeeder` (datos en `ADMIN_*` del `.env`).
- `User::isAdmin()` y el middleware `EnsureIsAdmin` (alias `admin`) protegen `/api/admin/*` y responden **403** a quien no sea super_admin. El frontend solo oculta menús; la seguridad está en la API.
- Todas las entradas se validan con Form Requests (`app/Http/Requests`) y todas las respuestas usan API Resources (`app/Http/Resources`).
- **Rate limiting**:
  - login: 5 intentos/min por email+IP y 20/min por IP
  - registro: 10/min
  - API: 120/min
  - webhooks: 60/min
- **No se almacenan datos de tarjeta.** Con una pasarela real, la tarjeta se tokeniza en el navegador con el SDK de la pasarela y a la API solo llega el token.
- Un cliente solo puede ver sus propios pedidos y direcciones: todas las consultas se filtran por el usuario autenticado.

## Flujo de compra

1. El carrito (`/api/cart/items`) guarda variantes y cantidades.
2. `POST /api/orders` crea el pedido dentro de una transacción (`app/Services/CheckoutService.php`):
   - bloquea las variantes (`SELECT … FOR UPDATE`), valida el stock y lo descuenta;
   - aplica el cupón;
   - guarda en `order_items` **el precio del momento** y copia la dirección en el pedido;
   - crea el pago y el envío en estado `pendiente`, y vacía el carrito.

   Si algo falla, no se guarda nada.
3. `POST /api/orders/{id}/pay` cobra con la pasarela configurada (hoy, **simulada**).
4. Estados del pedido: `pendiente → pagado → preparando → enviado → entregado`, más `cancelado` y `reembolsado`.
   - Las transiciones válidas están en `app/Enums/OrderStatus.php` y se aplican en `app/Services/OrderStatusService.php`.
   - Cancelar devuelve el stock y reembolsa el pago si estaba aprobado.

### Pagos y webhooks

- La interfaz `App\Payments\PaymentGateway` define `charge`, `refund` y `parseWebhook`.
- Hoy existe `SimulatedGateway`, que aprueba al instante. Envía `{"simulate":"rechazado"}` para probar un pago rechazado.
- Webhook: `POST /api/webhooks/payments/{proveedor}`
  - Se verifica la firma HMAC-SHA256 del cuerpo, que llega en la cabecera `X-Signature`, con `PAYMENT_WEBHOOK_SECRET`.
  - Es idempotente: repetir el mismo evento no tiene efecto.

**Para integrar Culqi o MercadoPago:**

1. Crea `app/Payments/Gateways/CulqiGateway.php` implementando `PaymentGateway`.
2. Regístrala en `PaymentGatewayManager::GATEWAYS`.
3. Agrégala a `PAYMENT_METHODS` en `.env` (por ejemplo `PAYMENT_METHODS=simulado,culqi`).
4. En el panel de la pasarela, configura la URL del webhook: `https://tu-dominio/api/webhooks/payments/culqi`.

## Endpoints

Todas las rutas llevan el prefijo `/api`. Las que requieren sesión usan la cabecera `Authorization: Bearer <token>`.

| Grupo | Endpoints |
|---|---|
| Auth | `POST /register`, `POST /login`, `POST /logout`, `GET /user` |
| Público | `GET /products` (filtros: `q`, `category`, `brand`, `min_price`, `max_price`, `in_stock`, `sort`, `per_page`, `page`), `GET /products/{slug}`, `GET /categories`, `GET /brands`, `GET /payment-methods` |
| Cliente | `GET/POST/PUT/DELETE /addresses`, `GET /cart`, `DELETE /cart`, `POST /cart/items`, `PATCH/DELETE /cart/items/{id}`, `POST /coupons/check`, `GET/POST /orders`, `GET /orders/{id}`, `POST /orders/{id}/pay`, `POST /orders/{id}/cancel`, `GET/POST /reviews` |
| Admin | `/admin/products` (CRUD), `POST /admin/products/{id}/variants`, `PUT/DELETE /admin/variants/{id}`, `POST /admin/products/{id}/images`, `DELETE /admin/images/{id}`, `GET /admin/inventory`, `/admin/categories`, `/admin/brands`, `/admin/coupons` (CRUD), `GET /admin/orders`, `GET /admin/orders/{id}`, `PATCH /admin/orders/{id}/status`, `PATCH /admin/orders/{id}/shipment`, `GET/PATCH/DELETE /admin/reviews`, `GET /admin/users`, `PATCH /admin/users/{id}/active`, `GET /admin/reports` |
| Webhook | `POST /webhooks/payments/{proveedor}` |

Para ver la lista completa: `php artisan route:list --path=api`.

## Reglas del negocio

- **Reseñas**: solo de productos comprados y pagados, una por cliente y producto. Quedan pendientes hasta que el admin las aprueba.
- **Borrado protegido**:
  - un producto o variante con ventas no se puede eliminar; se desactiva o se pone su stock en 0;
  - una categoría con productos no se puede eliminar.
- **Desactivar un usuario** cierra todas sus sesiones (revoca sus tokens).
- **CORS**: se permiten los orígenes de `FRONTEND_URL` y, en local, cualquier `http://localhost:<puerto>`.

## Tests

```powershell
php artisan test
```

Los tests usan SQLite en memoria, así que no tocan la base `tienda`. Cubren:

- registro, login, rate limiting y acceso de admin;
- filtros del catálogo;
- checkout: stock, precio congelado, cupones y rollback;
- pagos, webhook firmado y transiciones de estado;
- reseñas, CRUD de productos con imágenes y reportes.

## Estructura

```
app/
  Enums/                 Role, OrderStatus (transiciones), PaymentStatus, ShipmentStatus
  Http/Controllers/Api/  tienda y cliente
  Http/Controllers/Admin panel admin
  Http/Middleware/       EnsureIsAdmin
  Http/Requests/         validaciones (Form Requests)
  Http/Resources/        respuestas JSON (API Resources)
  Payments/              contrato de pasarela, pasarela simulada, manager
  Services/              CheckoutService, OrderStatusService, PaymentService
database/
  migrations/ factories/ seeders/
frontend/src/
  api/ context/ (Auth, Cart) components/ pages/ pages/admin/
```
