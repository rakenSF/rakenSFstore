/**
 * Pedidos de invitados (sin cuenta). El código de acceso viaja:
 * - en los enlaces, después de «#» (el navegador nunca lo envía al servidor ni en el Referer);
 * - en las llamadas a la API, en el encabezado X-Guest-Token (no queda en los registros).
 */
const GUEST_ORDERS_KEY = 'tienda_pedidos_invitado'

export const guestOrderUrl = (id, token) => `/pedido/${id}#t=${encodeURIComponent(token)}`
export const guestDocumentUrl = (documentId, token) => `/comprobante-pedido/${documentId}#t=${encodeURIComponent(token)}`
export const guestHeaders = (token) => ({ headers: { 'X-Guest-Token': token } })

/**
 * Lee el código del enlace actual. Acepta también los enlaces antiguos (?token=...) y los
 * pasa al formato nuevo para que el código deje de estar en la URL que ve el servidor.
 */
export function readGuestToken() {
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('t')
  if (fromHash) return fromHash

  const search = new URLSearchParams(window.location.search)
  const legacy = search.get('token')
  if (legacy) {
    search.delete('token')
    const query = search.toString()
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}#t=${encodeURIComponent(legacy)}`)
  }
  return legacy ?? ''
}

/** Guarda en el navegador los pedidos hechos sin cuenta, para poder volver a ellos. */
export function rememberGuestOrder(id, token) {
  try {
    const list = JSON.parse(localStorage.getItem(GUEST_ORDERS_KEY) ?? '[]')
    localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify([{ id, token, at: Date.now() }, ...list.filter((o) => o.id !== id)].slice(0, 20)))
  } catch {
    // Sin almacenamiento: el comprador conserva el enlace que se le muestra.
  }
}
