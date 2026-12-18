import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Cart from './pages/Cart'
import Catalog from './pages/Catalog'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import ProductDetail from './pages/ProductDetail'

// Lo que no es la compra principal (checkout, cuenta, caja y panel admin) se descarga solo al abrirlo.
const Addresses = lazy(() => import('./pages/Addresses'))
const Brands = lazy(() => import('./pages/Brands'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Contact = lazy(() => import('./pages/Contact'))
const DocumentView = lazy(() => import('./pages/DocumentView'))
const Favorites = lazy(() => import('./pages/Favorites'))
const GuestOrder = lazy(() => import('./pages/GuestOrder'))
const Login = lazy(() => import('./pages/Login'))
const OrderDetail = lazy(() => import('./pages/OrderDetail'))
const Orders = lazy(() => import('./pages/Orders'))
const Register = lazy(() => import('./pages/Register'))
const AdminBanners = lazy(() => import('./pages/admin/AdminBanners'))
const AdminBrands = lazy(() => import('./pages/admin/AdminBrands'))
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'))
const AdminCoupons = lazy(() => import('./pages/admin/AdminCoupons'))
const AdminDocuments = lazy(() => import('./pages/admin/AdminDocuments'))
const AdminInventory = lazy(() => import('./pages/admin/AdminInventory'))
const AdminKardex = lazy(() => import('./pages/admin/AdminKardex'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminOrderDetail = lazy(() => import('./pages/admin/AdminOrderDetail'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminProductEdit = lazy(() => import('./pages/admin/AdminProductEdit'))
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'))
const AdminPurchaseDetail = lazy(() => import('./pages/admin/AdminPurchaseDetail'))
const AdminPurchaseForm = lazy(() => import('./pages/admin/AdminPurchaseForm'))
const AdminPurchases = lazy(() => import('./pages/admin/AdminPurchases'))
const AdminReviews = lazy(() => import('./pages/admin/AdminReviews'))
const AdminSuppliers = lazy(() => import('./pages/admin/AdminSuppliers'))
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'))
const Dashboard = lazy(() => import('./pages/admin/Dashboard'))
const Pos = lazy(() => import('./pages/pos/Pos'))
const PosLayout = lazy(() => import('./pages/pos/PosLayout'))
const PosSales = lazy(() => import('./pages/pos/PosSales'))
const PosStock = lazy(() => import('./pages/pos/PosStock'))

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Público */}
        <Route index element={<Home />} />
        <Route path="catalogo" element={<Catalog />} />
        <Route path="producto/:slug" element={<ProductDetail />} />
        <Route path="favoritos" element={<Favorites />} />
        {/* Carrito y compra: también sin cuenta (como invitado) */}
        <Route path="carrito" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="pedido/:id" element={<GuestOrder />} />
        <Route path="comprobante-pedido/:id" element={<DocumentView />} />
        <Route path="marcas" element={<Brands />} />
        <Route path="contacto" element={<Contact />} />
        <Route path="login" element={<Login />} />
        <Route path="registro" element={<Register />} />

        {/* Cliente autenticado */}
        <Route element={<ProtectedRoute />}>
          <Route path="mis-pedidos" element={<Orders />} />
          <Route path="mis-pedidos/:id" element={<OrderDetail />} />
          <Route path="direcciones" element={<Addresses />} />
          <Route path="comprobante/:id" element={<DocumentView />} />
        </Route>

        {/* Caja de la tienda física: vendedores y super_admin */}
        <Route path="caja" element={<ProtectedRoute requireStaff />}>
          <Route element={<PosLayout />}>
            <Route index element={<Pos />} />
            <Route path="ventas" element={<PosSales />} />
            <Route path="stock" element={<PosStock />} />
          </Route>
        </Route>

        {/* Solo super_admin */}
        <Route path="admin" element={<ProtectedRoute requireAdmin />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="pedidos" element={<AdminOrders />} />
            <Route path="pedidos/:id" element={<AdminOrderDetail />} />
            <Route path="productos" element={<AdminProducts />} />
            <Route path="productos/:id" element={<AdminProductEdit />} />
            <Route path="inventario" element={<AdminInventory />} />
            <Route path="categorias" element={<AdminCategories />} />
            <Route path="marcas" element={<AdminBrands />} />
            <Route path="cupones" element={<AdminCoupons />} />
            <Route path="resenas" element={<AdminReviews />} />
            <Route path="usuarios" element={<AdminUsers />} />
            <Route path="compras" element={<AdminPurchases />} />
            <Route path="compras/nueva" element={<AdminPurchaseForm />} />
            <Route path="compras/:id" element={<AdminPurchaseDetail />} />
            <Route path="proveedores" element={<AdminSuppliers />} />
            <Route path="comprobantes" element={<AdminDocuments />} />
            <Route path="kardex" element={<AdminKardex />} />
            <Route path="banners" element={<AdminBanners />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
