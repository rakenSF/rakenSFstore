import { createContext, useContext, useEffect, useState } from 'react'

// Favoritos guardados en el navegador (la API aún no tiene favoritos).
const KEY = 'tienda_favoritos'
const FavoritesContext = createContext(null)

function readStored() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export function FavoritesProvider({ children }) {
  const [slugs, setSlugs] = useState(readStored)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(slugs))
    } catch {
      // Sin almacenamiento disponible: los favoritos duran solo esta sesión.
    }
  }, [slugs])

  const isFavorite = (slug) => slugs.includes(slug)
  const toggle = (slug) => setSlugs((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]))

  return <FavoritesContext.Provider value={{ slugs, isFavorite, toggle }}>{children}</FavoritesContext.Provider>
}

// oxlint-disable-next-line react/only-export-components -- hook del contexto, convención habitual
export function useFavorites() {
  return useContext(FavoritesContext)
}
