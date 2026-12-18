import { useEffect, useRef, useState } from 'react'
import api, { errorMessage } from '../api/client'
import Icon from './Icon'

const RULES = {
  dni: { pattern: /^\d{8}$/, source: 'RENIEC', max: 8, label: 'DNI' },
  ruc: { pattern: /^(10|15|16|17|20)\d{9}$/, source: 'SUNAT', max: 11, label: 'RUC' },
}

/**
 * Campo de DNI o RUC que consulta RENIEC/SUNAT al completar los dígitos y avisa con onFound(datos)
 * para autocompletar el formulario. Si la consulta falla, el usuario sigue llenando a mano.
 * kind: 'dni' | 'ruc'. maxLength permite documentos más largos (p. ej. carné de extranjería) sin consultar.
 */
export default function DocumentLookupField({
  kind,
  id,
  label,
  value,
  onChange,
  onFound,
  error,
  required = false,
  placeholder,
  maxLength,
  compact = false,
}) {
  const rule = RULES[kind]
  const [state, setState] = useState({ status: 'idle', message: '', data: null })
  const looked = useRef('')
  // Última versión del callback, para no repetir la consulta cuando el formulario cambia.
  const onFoundRef = useRef(onFound)
  useEffect(() => {
    onFoundRef.current = onFound
  })

  const complete = rule.pattern.test(value ?? '')

  const lookup = async (number) => {
    looked.current = number
    setState({ status: 'loading', message: '', data: null })
    try {
      const { data } = await api.get(`/lookup/${kind}/${number}`)
      setState({ status: 'found', message: '', data: data.data })
      onFoundRef.current?.(data.data)
    } catch (e) {
      setState({ status: 'error', message: errorMessage(e, 'No se pudo consultar. Completa los datos manualmente.'), data: null })
    }
  }

  // Consulta automática al completar el número (una sola vez por número).
  useEffect(() => {
    if (!complete || looked.current === value) return
    const timer = setTimeout(() => lookup(value), 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lookup depende solo de value y kind
  }, [value, complete])

  const found = state.status === 'found' && state.data
  const name = found ? (kind === 'dni' ? state.data.display_name : state.data.name) : ''

  return (
    <div className={`field lookup-field${compact ? ' lookup-compact' : ''}`}>
      {label && (
        <label htmlFor={id}>
          {label}
          {required && <b className="req"> *</b>}
        </label>
      )}
      <div className={`input-group is-${state.status}`}>
        <input
          id={id}
          value={value ?? ''}
          onChange={(e) => {
            const next = e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, maxLength ?? rule.max)
            if (next !== value && state.status !== 'idle') setState({ status: 'idle', message: '', data: null })
            onChange(next)
          }}
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder ?? `${rule.label} (${rule.max} dígitos)`}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={`${id}-status`}
          required={required}
        />
        <button
          type="button"
          className="input-group-btn"
          onClick={() => lookup(value)}
          disabled={!complete || state.status === 'loading'}
          title={`Consultar en ${rule.source}`}
          aria-label={`Consultar ${rule.label} en ${rule.source}`}
        >
          {state.status === 'loading' ? <span className="spinner spinner-sm" /> : <Icon name="search" size={18} />}
          {!compact && <span>Buscar</span>}
        </button>
      </div>
      <div id={`${id}-status`} aria-live="polite">
        {found && (
          <small className="lookup-ok">
            <Icon name="checkCircle" size={14} /> {rule.source}: {name}
          </small>
        )}
        {found && kind === 'ruc' && !state.data.is_active && (
          <small className="lookup-warn">
            Atención: contribuyente {state.data.status ?? ''} / {state.data.condition ?? ''}.
          </small>
        )}
        {state.status === 'error' && <small className="lookup-warn">{state.message}</small>}
        {error && <small className="text-danger">{error}</small>}
      </div>
    </div>
  )
}
