import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Addresses from './pages/Addresses'
import Cart from './pages/Cart'
import Catalog from './pages/Catalog'
import Checkout from './pages/Checkout'
import Home from './pages/Home'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import OrderDetail from './pages/OrderDetail'
import Orders from './pages/Orders'
import ProductDetail from './pages/ProductDetail'
import Register from './pages/Register'
import AdminBrands from './pages/admin/AdminBrands'
import AdminCategories from './pages/admin/AdminCategories'
import AdminCoupons from './pages/admin/AdminCoupons'
import AdminInventory from './pages/admin/AdminInventory'
import AdminLayout from './pages/admin/AdminLayout'
import AdminOrderDetail from './pages/admin/AdminOrderDetail'
import AdminOrders from './pages/admin/AdminOrders'
import AdminProductEdit from './pages/admin/AdminProductEdit'
import AdminProducts from './pages/admin/AdminProducts'
import AdminReviews from './pages/admin/AdminReviews'
import AdminUsers from './pages/admin/AdminUsers'
import Dashboard from './pages/admin/Dashboard'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Público */}
        <Route index element={<Home />} />
        <Route path="catalogo" element={<Catalog />} />
        <Route path="producto/:slug" element={<ProductDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="registro" element={<Register />} />

        {/* Cliente autenticado */}
        <Route element={<ProtectedRoute />}>
          <Route path="carrito" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="mis-pedidos" element={<Orders />} />
          <Route path="mis-pedidos/:id" element={<OrderDetail />} />
          <Route path="direcciones" element={<Addresses />} />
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
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
