import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'

/** GET simple con estado de carga/error. Pasa url = null para no cargar. `headers` es opcional. */
export default function useApi(url, params, headers) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(Boolean(url))
  const [error, setError] = useState('')
  const paramsKey = JSON.stringify(params ?? {})
  const headersKey = JSON.stringify(headers ?? {})

  const load = useCallback(async () => {
    if (!url) return
    setLoading(true)
    setError('')
    try {
      const res = await api.get(url, { params: JSON.parse(paramsKey), headers: JSON.parse(headersKey) })
      setData(res.data)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [url, paramsKey, headersKey])

  useEffect(() => {
    load()
  }, [load])

  return { data, setData, loading, error, reload: load }
}
