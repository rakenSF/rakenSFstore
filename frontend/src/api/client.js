import axios from 'axios'

const TOKEN_KEY = 'tienda_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

const api = axios.create({
  // Mismo dominio que la tienda; en desarrollo, Vite reenvía /api a Laravel.
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Si el token expiró o fue revocado, se limpia la sesión.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && tokenStore.get()) {
      tokenStore.clear()
      window.dispatchEvent(new Event('auth:logout'))
    }
    return Promise.reject(error)
  },
)

/** Mensaje legible de un error de la API. */
export function errorMessage(error, fallback = 'Ocurrió un error. Intenta de nuevo.') {
  const data = error?.response?.data
  if (data?.errors) {
    const first = Object.values(data.errors).flat()[0]
    if (first) return first
  }
  return data?.message || (error?.response ? fallback : 'No se pudo conectar con el servidor.')
}

/** Errores de validación por campo: { email: 'mensaje', ... } */
export function fieldErrors(error) {
  const errors = error?.response?.data?.errors ?? {}
  return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v[0]]))
}

export default api
