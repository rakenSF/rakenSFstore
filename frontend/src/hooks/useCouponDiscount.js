import { useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'

const NONE = { discount: 0, error: '' }

/** Calcula con la API el descuento de un cupón sobre el subtotal actual (se recalcula si cambia). */
export default function useCouponDiscount(code, subtotal) {
  const [state, setState] = useState(NONE)

  useEffect(() => {
    if (!code) return
    let cancelled = false
    api.post('/coupons/check', { code, subtotal }).then(
      ({ data }) => !cancelled && setState({ discount: Number(data.discount), error: '' }),
      (e) => !cancelled && setState({ discount: 0, error: errorMessage(e) }),
    )
    return () => {
      cancelled = true
    }
  }, [code, subtotal])

  return code ? state : NONE
}
