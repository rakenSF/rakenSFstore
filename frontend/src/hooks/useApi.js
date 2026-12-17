import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'

/** GET simple con estado de carga/error. Pasa url = null para no cargar. */
export default function useApi(url, params) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(Boolean(url))
  const [error, setError] = useState('')
  const paramsKey = JSON.stringify(params ?? {})

  const load = useCallback(async () => {
    if (!url) return
    setLoading(true)
    setError('')
    try {
      const res = await api.get(url, { params: JSON.parse(paramsKey) })
      setData(res.data)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [url, paramsKey])

  useEffect(() => {
    load()
  }, [load])

  return { data, setData, loading, error, reload: load }
}
