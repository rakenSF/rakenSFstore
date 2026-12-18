import { useId, useState } from 'react'
import Icon from './Icon'

/**
 * Campo de texto con etiqueta, ícono opcional, ayuda, error y (para contraseñas) botón de mostrar/ocultar.
 * El resto de props se pasan al <input>.
 */
export default function TextField({ label, icon, hint, error, type = 'text', required, className = '', ...props }) {
  const autoId = useId()
  const id = props.id ?? autoId
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <div className={`field text-field ${className}`}>
      <label htmlFor={id}>
        {label}
        {required && <b className="req"> *</b>}
      </label>
      <div className={`input-wrap${icon ? ' has-icon' : ''}${isPassword ? ' has-action' : ''}`}>
        {icon && <Icon name={icon} size={18} className="input-icon" />}
        <input
          {...props}
          id={id}
          type={isPassword && visible ? 'text' : type}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={hint || error ? `${id}-help` : undefined}
        />
        {isPassword && (
          <button type="button" className="input-action" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
            <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
          </button>
        )}
      </div>
      {(hint || error) && (
        <small id={`${id}-help`} className={error ? 'text-danger' : 'field-hint'}>
          {error || hint}
        </small>
      )}
    </div>
  )
}
