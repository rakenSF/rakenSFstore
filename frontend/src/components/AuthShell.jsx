import { Logo } from './Layout'
import Icon from './Icon'

const PERKS = [
  ['truck', 'Envíos a todo el Perú'],
  ['shield', 'Compra 100% segura'],
  ['receipt', 'Boleta o factura electrónica'],
  ['heart', 'Guarda tus favoritos y pedidos'],
]

/** Marco de las pantallas de acceso: panel de marca + tarjeta con el formulario. */
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand">
        <Logo />
        <h2>Tecnología para todo lo que necesitas</h2>
        <ul>
          {PERKS.map(([icon, text]) => (
            <li key={text}>
              <span>
                <Icon name={icon} size={18} />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </aside>
      <section className="auth-card">
        <h1>{title}</h1>
        {subtitle && <p className="auth-sub">{subtitle}</p>}
        {children}
      </section>
    </div>
  )
}
