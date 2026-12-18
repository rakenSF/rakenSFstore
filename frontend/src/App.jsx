import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Addresses from './pages/Addresses'
import Brands from './pages/Brands'
import Cart from './pages/Cart'
import Catalog from './pages/Catalog'
import Checkout from './pages/Checkout'
import Contact from './pages/Contact'
import DocumentView from './pages/DocumentView'
import Favorites from './pages/Favorites'
import GuestOrder from './pages/GuestOrder'
import Home from './pages/Home'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import OrderDetail from './pages/OrderDetail'
import Orders from './pages/Orders'
import ProductDetail from './pages/ProductDetail'
import Register from './pages/Register'
import AdminBanners from './pages/admin/AdminBanners'
import AdminBrands from './pages/admin/AdminBrands'
import AdminCategories from './pages/admin/AdminCategories'
import AdminCoupons from './pages/admin/AdminCoupons'
import AdminDocuments from './pages/admin/AdminDocuments'
import AdminInventory from './pages/admin/AdminInventory'
import AdminKardex from './pages/admin/AdminKardex'
import AdminLayout from './pages/admin/AdminLayout'
import AdminOrderDetail from './pages/admin/AdminOrderDetail'
import AdminOrders from './pages/admin/AdminOrders'
import AdminProductEdit from './pages/admin/AdminProductEdit'
import AdminProducts from './pages/admin/AdminProducts'
import AdminPurchaseDetail from './pages/admin/AdminPurchaseDetail'
import AdminPurchaseForm from './pages/admin/AdminPurchaseForm'
import AdminPurchases from './pages/admin/AdminPurchases'
import AdminReviews from './pages/admin/AdminReviews'
import AdminSuppliers from './pages/admin/AdminSuppliers'
import AdminUsers from './pages/admin/AdminUsers'
import Dashboard from './pages/admin/Dashboard'
import Pos from './pages/pos/Pos'
import PosLayout from './pages/pos/PosLayout'
import PosSales from './pages/pos/PosSales'
import PosStock from './pages/pos/PosStock'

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
