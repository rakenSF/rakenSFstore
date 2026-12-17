import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api/client'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)
const EMPTY = { items: [], items_count: 0, subtotal: 0 }

export function CartProvider({ children }) {
  const { user } = useAuth()
  const [cart, setCart] = useState(EMPTY)

  const refresh = useCallback(async () => {
    const { data } = await api.get('/cart')
    setCart(data)
    return data
  }, [])

  // Sincroniza el carrito con la API cuando cambia la sesión.
  useEffect(() => {
    let cancelled = false
    const load = user ? api.get('/cart').then(({ data }) => data) : Promise.resolve(EMPTY)
    load
      .catch(() => EMPTY)
      .then((data) => {
        if (!cancelled) setCart(data)
      })
    return () => {
      cancelled = true
    }
  }, [user])

  const add = async (variantId, quantity = 1) => {
    const { data } = await api.post('/cart/items', { variant_id: variantId, quantity })
    setCart(data)
  }

  const update = async (itemId, quantity) => {
    const { data } = await api.patch(`/cart/items/${itemId}`, { quantity })
    setCart(data)
  }

  const remove = async (itemId) => {
    const { data } = await api.delete(`/cart/items/${itemId}`)
    setCart(data)
  }

  return (
    <CartContext.Provider value={{ cart, refresh, add, update, remove, reset: () => setCart(EMPTY) }}>
      {children}
    </CartContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components -- hook del contexto, convención habitual
export function useCart() {
  return useContext(CartContext)
}
