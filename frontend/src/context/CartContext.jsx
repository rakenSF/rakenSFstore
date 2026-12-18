import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api/client'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)
const EMPTY = { items: [], items_count: 0, subtotal: 0 }
const COUPON_KEY = 'tienda_cupon'
const GUEST_CART_KEY = 'tienda_carrito'

// El cupón validado en el carrito se recuerda durante la sesión para usarlo en el checkout.
function readCoupon() {
  try {
    return JSON.parse(sessionStorage.getItem(COUPON_KEY) ?? 'null')
  } catch {
    return null
  }
}

/** Carrito de invitado: [{ variant_id, quantity }] guardado en el navegador. */
function readGuestItems() {
  try {
    const items = JSON.parse(localStorage.getItem(GUEST_CART_KEY) ?? '[]')
    return Array.isArray(items) ? items.filter((i) => i && i.variant_id && i.quantity > 0) : []
  } catch {
    return []
  }
}

function writeGuestItems(items) {
  try {
    if (items.length) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
    else localStorage.removeItem(GUEST_CART_KEY)
  } catch {
    // Sin almacenamiento: el carrito dura mientras la página esté abierta.
  }
}

/** Error con la misma forma que los de la API, para mostrarlo igual en la interfaz. */
const apiLikeError = (message) => Object.assign(new Error(message), { response: { data: { message } } })

/**
 * Carrito de compras. Con sesión iniciada vive en la API; sin cuenta se guarda en el navegador
 * y la API solo calcula precios y stock (POST /cart/preview). Al iniciar sesión se juntan.
 */
export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth()
  const [cart, setCart] = useState(EMPTY)
  const [coupon, setCouponState] = useState(readCoupon)
  const isGuest = !user

  const setCoupon = useCallback((value) => {
    setCouponState(value)
    try {
      if (value) sessionStorage.setItem(COUPON_KEY, JSON.stringify(value))
      else sessionStorage.removeItem(COUPON_KEY)
    } catch {
      // Sin almacenamiento: el cupón dura mientras la página esté abierta.
    }
  }, [])

  const previewGuest = useCallback(async (items) => {
    if (items.length === 0) return EMPTY
    const { data } = await api.post('/cart/preview', { items })
    return data
  }, [])

  const refresh = useCallback(async () => {
    const data = user ? (await api.get('/cart')).data : await previewGuest(readGuestItems())
    setCart(data)
    return data
  }, [user, previewGuest])

  // Al cambiar la sesión: con cuenta se juntan los productos del invitado; sin cuenta se usa el del navegador.
  useEffect(() => {
    if (authLoading) return
    let cancelled = false
    const load = async () => {
      if (user) {
        const guestItems = readGuestItems()
        if (guestItems.length) {
          const { data } = await api.post('/cart/merge', { items: guestItems })
          writeGuestItems([])
          return data
        }
        return (await api.get('/cart')).data
      }
      return previewGuest(readGuestItems())
    }
    load()
      .catch(() => EMPTY)
      .then((data) => {
        if (!cancelled) setCart(data)
      })
    return () => {
      cancelled = true
    }
  }, [user, authLoading, previewGuest])

  /** Cambia la cantidad de una variante en el carrito de invitado, respetando el stock. */
  const setGuestQuantity = async (variantId, quantityOf) => {
    const items = readGuestItems()
    const current = items.find((i) => i.variant_id === variantId)
    const quantity = quantityOf(current?.quantity ?? 0)
    const next = quantity > 0
      ? current
        ? items.map((i) => (i.variant_id === variantId ? { ...i, quantity } : i))
        : [...items, { variant_id: variantId, quantity }]
      : items.filter((i) => i.variant_id !== variantId)

    const data = await previewGuest(next)
    const line = data.items.find((i) => i.variant.id === variantId)
    if (line && line.quantity > line.variant.stock) {
      throw apiLikeError(line.variant.stock > 0 ? `Solo quedan ${line.variant.stock} unidades disponibles.` : 'Este producto está agotado.')
    }
    writeGuestItems(next)
    setCart(data)
  }

  const add = async (variantId, quantity = 1) => {
    if (isGuest) return setGuestQuantity(variantId, (q) => q + quantity)
    const { data } = await api.post('/cart/items', { variant_id: variantId, quantity })
    setCart(data)
  }

  // En el carrito de invitado, el id de cada línea es el id de la variante.
  const update = async (itemId, quantity) => {
    if (isGuest) return setGuestQuantity(itemId, () => quantity)
    const { data } = await api.patch(`/cart/items/${itemId}`, { quantity })
    setCart(data)
  }

  const remove = async (itemId) => {
    if (isGuest) return setGuestQuantity(itemId, () => 0)
    const { data } = await api.delete(`/cart/items/${itemId}`)
    setCart(data)
  }

  /** Vacía el carrito local (por ejemplo, tras comprar como invitado). */
  const reset = () => {
    writeGuestItems([])
    setCart(EMPTY)
  }

  return (
    <CartContext.Provider value={{ cart, refresh, add, update, remove, reset, coupon, setCoupon, isGuest }}>{children}</CartContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components -- hook del contexto, convención habitual
export function useCart() {
  return useContext(CartContext)
}
