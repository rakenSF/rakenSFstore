import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api, { tokenStore } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()))

  useEffect(() => {
    if (!tokenStore.get()) return
    api
      .get('/user')
      .then(({ data }) => setUser(data))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('auth:logout', onLogout)
    return () => window.removeEventListener('auth:logout', onLogout)
  }, [])

  const startSession = ({ user, token }) => {
    tokenStore.set(token)
    setUser(user)
    return user
  }

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/login', { email, password })
    return startSession(data)
  }, [])

  const register = useCallback(async (form) => {
    const { data } = await api.post('/register', form)
    return startSession(data)
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/logout')
    } catch {
      // aunque falle la llamada, se cierra la sesión local
    }
    tokenStore.clear()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        isAdmin: Boolean(user?.is_admin),
        // Personal de la tienda (admin o vendedor): acceso a la caja.
        isStaff: Boolean(user?.is_staff),
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components -- hook del contexto, convención habitual
export function useAuth() {
  return useContext(AuthContext)
}
