import { useCallback, useEffect, useRef, useState } from 'react'
import api, { errorMessage } from '../api/client'

/**
 * GET simple con estado de carga/error. Pasa url = null para no cargar. `headers` es opcional.
 * Si cambian la URL o los parámetros antes de que llegue la respuesta, la petición anterior se
 * cancela: así una respuesta vieja nunca pisa a la nueva (filtros del catálogo, buscador...).
 */
export default function useApi(url, params, headers) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(Boolean(url))
  const [error, setError] = useState('')
  const paramsKey = JSON.stringify(params ?? {})
  const headersKey = JSON.stringify(headers ?? {})
  const controllerRef = useRef(null)

  const load = useCallback(async () => {
    controllerRef.current?.abort()
    if (!url) return
    const controller = new AbortController()
    controllerRef.current = controller

    setLoading(true)
    setError('')
    try {
      const res = await api.get(url, { params: JSON.parse(paramsKey), headers: JSON.parse(headersKey), signal: controller.signal })
      setData(res.data)
    } catch (e) {
      if (controller.signal.aborted) return
      setError(errorMessage(e))
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [url, paramsKey, headersKey])

  useEffect(() => {
    load()
    return () => controllerRef.current?.abort()
  }, [load])

  return { data, setData, loading, error, reload: load }
}
