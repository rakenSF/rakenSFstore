import { useState } from 'react'
import api, { errorMessage } from '../api/client'
import { formatMoney } from '../utils/format'
import { guestHeaders } from '../utils/guestOrders'
import Alert from './Alert'
import Icon from './Icon'

/** Logotipo simple (texto) de cada medio de pago, sin imágenes de terceros. */
export function PaymentLogo({ method }) {
  if (method.type === 'card') {
    return (
      <span className="pay-logo pay-logo-card" aria-hidden="true">
        <span className="visa">VISA</span>
        <span className="mc">
          <i />
          <i />
        </span>
      </span>
    )
  }
  if (method.key === 'yape') return <span className="pay-logo pay-logo-yape" aria-hidden="true">yape</span>
  if (method.key === 'plin') return <span className="pay-logo pay-logo-plin" aria-hidden="true">plin</span>
  return (
    <span className="pay-logo pay-logo-bank" aria-hidden="true">
      <Icon name="bank" size={26} />
    </span>
  )
}

/**
 * Completa el pago de un pedido pendiente.
 * - Tarjeta: con la pasarela simulada se aprueba al instante (con una real, aquí iría su formulario seguro).
 * - Yape / Plin / transferencia: muestra los datos y pide el código de operación.
 */
export default function PaymentPanel({ order, method, onDone, guestToken }) {
  const [reference, setReference] = useState(order.payment?.reference ?? '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })
  const manual = method?.type === 'manual'

  const pay = async (extra) => {
    setBusy(true)
    setMsg({})
    try {
      // Los invitados pagan con el código de acceso de su pedido.
      const { data } = guestToken
        ? await api.post(`/guest/orders/${order.id}/pay`, extra, guestHeaders(guestToken))
        : await api.post(`/orders/${order.id}/pay`, extra)
      if (data.payment.status === 'rechazado') {
        setMsg({ type: 'error', text: 'El pago fue rechazado. Revisa los datos o intenta con otro medio.' })
      }
      onDone?.(data.order, data.payment)
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  if (manual) {
    return (
      <div className="payment-panel">
        <div className="pay-instructions">
          <PaymentLogo method={method} />
          <div>
            <p>
              Paga <strong>{formatMoney(order.total)}</strong> con {method.label}:
            </p>
            <p className="pay-account">{method.account}</p>
            <p className="small muted">A nombre de {method.holder}</p>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            pay({ reference: reference.trim() })
          }}
        >
          <label className="field">
            <span>Código de operación *</span>
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ej. 12345678" maxLength={100} required />
          </label>
          <Alert type={msg.type}>{msg.text}</Alert>
          <button className="btn btn-lg btn-block" disabled={busy || !reference.trim()}>
            {busy ? 'Enviando…' : order.payment?.reference ? 'Actualizar código de operación' : 'Ya pagué, enviar código'}
          </button>
        </form>
        <p className="small muted">Verificamos los pagos en minutos dentro del horario de atención y te avisamos por correo.</p>
      </div>
    )
  }

  return (
    <div className="payment-panel">
      <div className="pay-instructions">
        <PaymentLogo method={method ?? { type: 'card' }} />
        <p>
          Total a pagar: <strong>{formatMoney(order.total)}</strong>
        </p>
      </div>
      <p className="small muted">
        <Icon name="lock" size={14} /> Entorno de pruebas: el pago con tarjeta se aprueba al instante. Nunca almacenamos los datos de tu
        tarjeta.
      </p>
      <Alert type={msg.type}>{msg.text}</Alert>
      <button type="button" className="btn btn-lg btn-block" disabled={busy} onClick={() => pay({ simulate: 'aprobado' })}>
        <Icon name="lock" size={18} /> {busy ? 'Procesando…' : `Pagar ${formatMoney(order.total)}`}
      </button>
      {order.payment?.method === 'simulado' && (
        <button type="button" className="btn btn-ghost btn-sm btn-block" disabled={busy} onClick={() => pay({ simulate: 'rechazado' })}>
          Simular pago rechazado
        </button>
      )}
    </div>
  )
}
