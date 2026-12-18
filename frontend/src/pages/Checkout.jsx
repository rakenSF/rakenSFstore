import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../api/client'
import { AddressFields } from '../components/AddressForm'
import Alert from '../components/Alert'
import DocumentLookupField from '../components/DocumentLookupField'
import Icon from '../components/Icon'
import Loader from '../components/Loader'
import PaymentPanel, { PaymentLogo } from '../components/PaymentPanel'
import ProductImage from '../components/ProductImage'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import useApi from '../hooks/useApi'
import useCouponDiscount from '../hooks/useCouponDiscount'
import { EMPTY_ADDRESS, addressLines, fiscalAddress, saveAddress } from '../utils/address'
import { formatMoney } from '../utils/format'

const GUEST_ORDERS_KEY = 'tienda_pedidos_invitado'

/** Enlace privado del pedido de un invitado. */
const guestOrderUrl = (id, token) => `/pedido/${id}?token=${encodeURIComponent(token)}`

/** Guarda en el navegador los pedidos hechos sin cuenta, para poder volver a ellos. */
function rememberGuestOrder(id, token) {
  try {
    const list = JSON.parse(localStorage.getItem(GUEST_ORDERS_KEY) ?? '[]')
    localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify([{ id, token, at: Date.now() }, ...list.filter((o) => o.id !== id)].slice(0, 20)))
  } catch {
    // Sin almacenamiento: el comprador conserva el enlace que se le muestra.
  }
}

const STEPS = ['Datos de envío', 'Pago', 'Confirmación']

function Stepper({ step, onBack }) {
  return (
    <ol className="stepper">
      {STEPS.map((label, i) => {
        const content = (
          <>
            <span className="stepper-dot">{i < step ? <Icon name="check" size={14} /> : i + 1}</span>
            <span>{label}</span>
          </>
        )
        return (
          <li key={label} className={i < step ? 'done' : i === step ? 'current' : ''} aria-current={i === step ? 'step' : undefined}>
            {onBack && i < step ? (
              <button type="button" className="stepper-link" onClick={() => onBack(i)}>
                {content}
              </button>
            ) : (
              content
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** Tarjetas para elegir el medio de pago. */
function MethodPicker({ methods, value, onChange, disabled }) {
  return (
    <div className="pay-methods" role="radiogroup" aria-label="Método de pago">
      {methods.map((m) => (
        <label key={m.key} className={`pay-method${value === m.key ? ' selected' : ''}${disabled ? ' disabled' : ''}`}>
          <input type="radio" name="method" checked={value === m.key} disabled={disabled} onChange={() => onChange(m.key)} />
          <PaymentLogo method={m} />
          <span>
            <strong>{m.label}</strong>
            {m.description && <span className="small muted">{m.description}</span>}
          </span>
        </label>
      ))}
    </div>
  )
}

const ADDRESS_REQUIRED = ['document_number', 'street', 'department', 'province', 'district']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function shippingFor(department, shipping) {
  if (!department || !shipping) return null
  const local = shipping.local_departments.some((d) => d.toLowerCase() === department.toLowerCase())
  return local ? shipping.local_cost : shipping.province_cost
}

function OrderSummary({ items, subtotal, discount, couponCode, shippingCost, total, children }) {
  return (
    <aside className="card summary-card checkout-summary">
      <h2>Resumen de compra</h2>
      <ul className="summary-items">
        {items.map((i) => (
          <li key={i.id}>
            <span className="summary-thumb">
              <ProductImage src={i.image} alt="" category={i.category} size="sm" />
            </span>
            <span className="grow">
              {i.name}
              <span className="muted small">x{i.quantity}</span>
            </span>
            <strong>{formatMoney(i.total)}</strong>
          </li>
        ))}
      </ul>
      <div className="summary-row">
        <span>Subtotal:</span>
        <span>{formatMoney(subtotal)}</span>
      </div>
      {discount > 0 && (
        <div className="summary-row text-success">
          <span>Descuento{couponCode && ` (${couponCode})`}:</span>
          <span>-{formatMoney(discount)}</span>
        </div>
      )}
      <div className="summary-row">
        <span>Envío:</span>
        <span>{shippingCost == null ? <span className="muted small">Elige tu departamento</span> : formatMoney(shippingCost)}</span>
      </div>
      <div className="summary-row total">
        <span>Total:</span>
        <strong>{formatMoney(total)}</strong>
      </div>
      {children}
      <p className="secure-note">
        <Icon name="lock" size={14} /> Compra 100% segura
      </p>
    </aside>
  )
}

export default function Checkout() {
  const { user } = useAuth()
  const { cart, refresh, coupon, setCoupon, reset, isGuest } = useCart()
  // Sin cuenta no hay direcciones guardadas: se compra como invitado.
  const addresses = useApi(user ? '/addresses' : null)
  const options = useApi('/checkout/options')
  const couponPreview = useCouponDiscount(coupon?.code, cart.subtotal)

  const [step, setStep] = useState(0)
  const [addressId, setAddressId] = useState(null)
  const [newAddress, setNewAddress] = useState(null)
  const [addressErrors, setAddressErrors] = useState({})
  const [methodKey, setMethodKey] = useState(null)
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [placing, setPlacing] = useState(false)
  const [billing, setBilling] = useState({ type: 'boleta', ruc: '', name: '', address: '' })
  const [billingErrors, setBillingErrors] = useState({})
  const [contact, setContact] = useState({ name: '', email: '', phone: '' })
  const [contactErrors, setContactErrors] = useState({})
  const [guestToken, setGuestToken] = useState(null)
  const [switching, setSwitching] = useState(false)

  if (addresses.loading || options.loading) return <Loader />

  const saved = addresses.data ?? []
  const methods = options.data?.payment_methods ?? []
  // Sin direcciones guardadas se muestra directamente el formulario.
  const usingNew = newAddress !== null || saved.length === 0
  const addressForm = newAddress ?? { ...EMPTY_ADDRESS, recipient: user?.name ?? '', phone: user?.phone ?? '' }
  const selected = saved.find((a) => a.id === addressId) ?? saved[0]
  const currentKey = order?.payment?.method ?? methodKey ?? methods[0]?.key
  const method = methods.find((m) => m.key === currentKey) ?? methods[0]
  const shipTo = usingNew
    ? { ...addressForm, recipient: addressForm.recipient || contact.name, phone: addressForm.phone || contact.phone }
    : selected

  if (!order && cart.items.length === 0) {
    return (
      <div className="empty cart-empty">
        <Icon name="cart" size={64} />
        <h1>No hay productos para comprar</h1>
        <Link to="/catalogo" className="btn btn-lg">
          Ir al catálogo
        </Link>
      </div>
    )
  }

  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
  const goTo = (n) => {
    setError('')
    setStep(n)
    scrollTop()
  }

  /** Errores de la API con prefijo («address.street») → { street: '...' }. */
  const errorsUnder = (fields, prefix) =>
    Object.fromEntries(Object.entries(fields).filter(([k]) => k.startsWith(`${prefix}.`)).map(([k, v]) => [k.slice(prefix.length + 1), v]))

  /** Paso 1 → 2: revisa los datos sin crear todavía el pedido (se puede volver sin perder nada). */
  const continueToPayment = async () => {
    setError('')
    const contactErr = {}
    if (isGuest) {
      if (!contact.name.trim()) contactErr.name = 'Ingresa tu nombre.'
      if (!EMAIL_RE.test(contact.email.trim())) contactErr.email = 'Ingresa un correo válido.'
      if (!contact.phone.trim()) contactErr.phone = 'Ingresa tu celular.'
    }
    const addrErr = {}
    if (usingNew) {
      ADDRESS_REQUIRED.forEach((k) => {
        if (!String(addressForm[k] ?? '').trim()) addrErr[k] = 'Este campo es obligatorio.'
      })
      if (!isGuest && !addressForm.recipient.trim()) addrErr.recipient = 'Este campo es obligatorio.'
      if (!isGuest && !addressForm.phone.trim()) addrErr.phone = 'Este campo es obligatorio.'
    }
    const billErr = {}
    if (billing.type === 'factura') {
      if (!/^\d{11}$/.test(billing.ruc)) billErr.ruc = 'El RUC debe tener 11 dígitos.'
      if (!billing.name.trim()) billErr.name = 'Ingresa la razón social.'
      if (!billing.address.trim()) billErr.address = 'Ingresa la dirección fiscal.'
    }
    setContactErrors(contactErr)
    setAddressErrors(addrErr)
    setBillingErrors(billErr)
    if (Object.keys({ ...contactErr, ...addrErr, ...billErr }).length) {
      setError('Revisa los campos marcados en rojo.')
      return
    }

    // Con cuenta, la dirección nueva se guarda ahora (la API valida el DNI, etc.).
    if (!isGuest && usingNew) {
      setPlacing(true)
      try {
        const address = (await saveAddress(addressForm)).data
        addresses.setData([address, ...saved])
        setAddressId(address.id)
        setNewAddress(null)
      } catch (err) {
        setAddressErrors(fieldErrors(err))
        setError(errorMessage(err))
        return
      } finally {
        setPlacing(false)
      }
    }
    goTo(1)
  }

  /** Paso 2: crea el pedido con el método elegido. */
  const placeOrder = async () => {
    setPlacing(true)
    setError('')
    try {
      const billingPayload = billing.type === 'factura' ? billing : { type: 'boleta' }
      if (isGuest) {
        const { data } = await api.post('/guest/checkout', {
          items: cart.items.map((i) => ({ variant_id: i.variant.id, quantity: i.quantity })),
          contact,
          address: shipTo,
          coupon_code: coupon?.code ?? null,
          payment_method: method.key,
          billing: billingPayload,
        })
        setOrder(data.order)
        setGuestToken(data.token)
        rememberGuestOrder(data.order.id, data.token)
        reset()
      } else {
        const { data } = await api.post('/orders', {
          address_id: selected.id,
          coupon_code: coupon?.code ?? null,
          payment_method: method.key,
          billing: billingPayload,
        })
        setOrder(data)
        refresh().catch(() => {})
      }
      setCoupon(null)
      scrollTop()
    } catch (err) {
      const fields = fieldErrors(err)
      const contactErr = errorsUnder(fields, 'contact')
      const addrErr = errorsUnder(fields, 'address')
      const billErr = errorsUnder(fields, 'billing')
      setError(errorMessage(err))
      // Si el problema está en los datos, se vuelve al paso 1 con los campos marcados.
      if (Object.keys({ ...contactErr, ...addrErr, ...billErr }).length) {
        setContactErrors(contactErr)
        setAddressErrors(addrErr)
        setBillingErrors(billErr)
        setStep(0)
        scrollTop()
      }
      refresh().catch(() => {})
    } finally {
      setPlacing(false)
    }
  }

  /** Cambiar de método: antes del pedido es local; después, se actualiza el pago pendiente. */
  const changeMethod = async (key) => {
    setError('')
    if (!order) {
      setMethodKey(key)
      return
    }
    if (key === order.payment?.method) return
    setSwitching(true)
    try {
      const { data } = guestToken
        ? await api.patch(`/guest/orders/${order.id}/payment-method`, { payment_method: key, token: guestToken })
        : await api.patch(`/orders/${order.id}/payment-method`, { payment_method: key })
      setOrder(data)
      setMethodKey(key)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSwitching(false)
    }
  }

  const shippingCost = order ? order.shipping_cost : shippingFor(shipTo?.department, options.data?.shipping)
  const discount = couponPreview.discount
  const total = Math.max(0, cart.subtotal - discount) + (shippingCost ?? 0)

  const summary = order ? (
    <OrderSummary
      items={order.items.map((i) => ({ id: i.id, name: i.product_name, quantity: i.quantity, total: i.line_total }))}
      subtotal={order.subtotal}
      discount={order.discount}
      couponCode={order.coupon}
      shippingCost={order.shipping_cost}
      total={order.total}
    />
  ) : (
    <OrderSummary
      items={cart.items.map((i) => ({
        id: i.id,
        name: `${i.product.name}${i.variant.name ? ` (${i.variant.name})` : ''}`,
        quantity: i.quantity,
        total: i.line_total,
        image: i.product.image,
        category: i.product.category,
      }))}
      subtotal={cart.subtotal}
      discount={discount}
      couponCode={coupon?.code}
      shippingCost={shippingCost}
      total={total}
    >
      {couponPreview.error && <p className="text-danger small">{couponPreview.error}</p>}
      <Alert>{error}</Alert>
      {step === 0 ? (
        <button type="button" className="btn btn-lg btn-block" disabled={placing} onClick={continueToPayment}>
          {placing ? 'Guardando…' : 'Continuar al pago'} <Icon name="arrowRight" size={18} />
        </button>
      ) : (
        <>
          <button type="button" className="btn btn-lg btn-block" disabled={placing || !method} onClick={placeOrder}>
            {placing ? 'Procesando…' : 'Realizar pedido'} <Icon name="arrowRight" size={18} />
          </button>
          <button type="button" className="btn btn-ghost btn-block checkout-back" onClick={() => goTo(0)}>
            <Icon name="chevronLeft" size={16} /> Volver a mis datos
          </button>
        </>
      )}
    </OrderSummary>
  )

  // ---------- Paso 3: confirmación ----------
  if (order && step === 2) {
    const paid = order.payment?.status === 'aprobado'
    const waitingVerification = method?.type === 'manual' && Boolean(order.payment?.reference)
    return (
      <div className="checkout">
        <Stepper step={2} />
        <div className="checkout-grid checkout-grid-2">
          <section className="card confirmation">
            <Icon name="checkCircle" size={64} className="confirmation-icon" />
            <h2>{paid ? '¡Gracias por tu compra!' : '¡Pedido registrado!'}</h2>
            <p>
              Tu pedido <strong>#{order.id}</strong>{' '}
              {paid
                ? 'fue pagado correctamente. Te avisaremos cuando salga a despacho.'
                : waitingVerification
                  ? `está en verificación. Confirmaremos tu pago con ${method.label} en breve.`
                  : 'quedó registrado.'}
            </p>
            <div className="confirmation-address">
              <strong>Se enviará a:</strong>
              {addressLines(order.shipping_address).map((line) => (
                <span key={line}>{line}</span>
              ))}
            </div>
            {guestToken && (
              <p className="guest-note">
                <Icon name="mail" size={16} />
                <span>
                  Guarda este enlace para seguir tu pedido sin cuenta:{' '}
                  <Link to={guestOrderUrl(order.id, guestToken)}>ver pedido #{order.id}</Link>. También lo dejamos guardado en este navegador.
                </span>
              </p>
            )}
            <div className="row">
              <Link to={guestToken ? guestOrderUrl(order.id, guestToken) : `/mis-pedidos/${order.id}`} className="btn">
                Ver mi pedido
              </Link>
              {order.document && (
                <Link
                  to={guestToken ? `/comprobante-pedido/${order.document.id}?token=${encodeURIComponent(guestToken)}` : `/comprobante/${order.document.id}`}
                  className="btn btn-ghost"
                >
                  Ver {order.document.type === 'factura' ? 'factura' : 'boleta'}
                </Link>
              )}
              <Link to="/catalogo" className="btn btn-ghost">
                Seguir comprando
              </Link>
            </div>
          </section>
          {summary}
        </div>
      </div>
    )
  }

  // ---------- Paso 2: método de pago (antes y después de crear el pedido) ----------
  if (step === 1) {
    return (
      <div className="checkout">
        <Stepper step={1} onBack={order ? null : goTo} />
        <div className="checkout-grid checkout-grid-2">
          <div className="checkout-col">
            {!order ? (
              <section className="card checkout-recap">
                <div className="checkout-recap-head">
                  <h2>Tus datos</h2>
                  <button type="button" className="link-btn" onClick={() => goTo(0)}>
                    <Icon name="chevronLeft" size={14} /> Editar
                  </button>
                </div>
                <div className="checkout-recap-grid">
                  <div>
                    <span className="muted small">Enviar a</span>
                    {addressLines(shipTo).map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </div>
                  <div>
                    <span className="muted small">Comprobante</span>
                    <span>{billing.type === 'factura' ? `Factura · RUC ${billing.ruc}` : 'Boleta'}</span>
                    {billing.type === 'factura' && <span className="small">{billing.name}</span>}
                    {isGuest && (
                      <>
                        <span className="muted small recap-gap">Contacto</span>
                        <span className="small">{contact.email}</span>
                      </>
                    )}
                  </div>
                </div>
              </section>
            ) : (
              <p className="checkout-reserved">
                <Icon name="checkCircle" size={18} />
                <span>
                  Tu pedido <strong>#{order.id}</strong> quedó reservado. Si lo prefieres, puedes cambiar el método de pago antes de pagar.
                </span>
              </p>
            )}

            <section className="card">
              <h2>{order ? 'Método de pago' : 'Elige cómo pagar'}</h2>
              <MethodPicker methods={methods} value={method?.key} onChange={changeMethod} disabled={switching} />
              {order && <Alert>{error}</Alert>}
              {!order && (
                <p className="small muted">
                  <Icon name="lock" size={14} /> Nunca almacenamos los datos de tu tarjeta.
                </p>
              )}
            </section>

            {order && (
              <section className="card">
                <h2>Pago del pedido #{order.id}</h2>
                <PaymentPanel
                  key={`${order.payment?.id}-${order.payment?.method}`}
                  order={order}
                  method={method}
                  guestToken={guestToken}
                  onDone={(updated, payment) => {
                    setOrder(updated)
                    if (payment.status === 'aprobado' || (method?.type === 'manual' && payment.reference)) goTo(2)
                  }}
                />
                <p className="small muted">
                  También puedes pagarlo más tarde desde{' '}
                  <Link to={guestToken ? guestOrderUrl(order.id, guestToken) : `/mis-pedidos/${order.id}`}>
                    {guestToken ? 'el enlace de tu pedido' : 'Mis pedidos'}
                  </Link>
                  .
                </p>
              </section>
            )}
          </div>
          {summary}
        </div>
      </div>
    )
  }

  // ---------- Paso 1: datos de contacto, envío y comprobante ----------
  return (
    <div className="checkout">
      <Stepper step={0} />
      <Alert>{addresses.error || options.error}</Alert>

      <div className="checkout-grid checkout-grid-2">
        <div className="checkout-col">
          <section className="card">
            {isGuest && (
              <div className="guest-box">
                <div className="guest-box-head">
                  <h2>Tus datos</h2>
                  <span className="small muted">
                    ¿Tienes cuenta?{' '}
                    <Link to="/login" state={{ from: { pathname: '/checkout' } }}>
                      Inicia sesión
                    </Link>
                  </span>
                </div>
                <p className="small muted">Compra sin registrarte: solo necesitamos cómo contactarte sobre tu pedido.</p>
                <div className="address-fields">
                  {[
                    ['name', 'Nombre completo', { autoComplete: 'name', placeholder: 'Juan Pérez' }],
                    ['email', 'Correo electrónico', { type: 'email', autoComplete: 'email', placeholder: 'Para enviarte el estado de tu pedido' }],
                    ['phone', 'Celular', { inputMode: 'tel', autoComplete: 'tel', placeholder: '9XX XXX XXX' }],
                  ].map(([key, label, props]) => (
                    <label key={key} className="field">
                      <span>
                        {label} <b className="req">*</b>
                      </span>
                      <input value={contact[key]} onChange={(e) => setContact({ ...contact, [key]: e.target.value })} required {...props} />
                      {contactErrors[key] && <small className="text-danger">{contactErrors[key]}</small>}
                    </label>
                  ))}
                </div>
              </div>
            )}
            <h2>Datos de envío</h2>
            {saved.length > 0 && (
              <div className="saved-addresses">
                {saved.map((a) => (
                  <label key={a.id} className="radio-card">
                    <input
                      type="radio"
                      name="address"
                      checked={!usingNew && selected?.id === a.id}
                      onChange={() => {
                        setAddressId(a.id)
                        setNewAddress(null)
                      }}
                    />
                    <span className="small">
                      {addressLines(a).map((line) => (
                        <span key={line} className="address-line">
                          {line}
                        </span>
                      ))}
                    </span>
                  </label>
                ))}
                <label className="radio-card">
                  <input type="radio" name="address" checked={usingNew} onChange={() => setNewAddress(addressForm)} />
                  <span>Enviar a otra dirección</span>
                </label>
              </div>
            )}
            {usingNew && <AddressFields form={addressForm} onChange={setNewAddress} errors={addressErrors} />}
          </section>

          <section className="card">
            <h2>Comprobante</h2>
            <div className="segmented" role="radiogroup" aria-label="Tipo de comprobante">
              {['boleta', 'factura'].map((t) => (
                <button key={t} type="button" className={billing.type === t ? 'active' : ''} onClick={() => setBilling({ ...billing, type: t })}>
                  {t === 'boleta' ? 'Boleta' : 'Factura'}
                </button>
              ))}
            </div>
            <p className="small muted">
              {billing.type === 'boleta' ? 'La boleta se emite con el DNI de la dirección de envío.' : 'Para empresas: ingresa el RUC y se completan los datos.'}
            </p>
            {billing.type === 'factura' && (
              <div className="address-fields">
                <DocumentLookupField
                  kind="ruc"
                  id="billing-ruc"
                  label="RUC"
                  required
                  value={billing.ruc}
                  onChange={(v) => setBilling({ ...billing, ruc: v })}
                  onFound={(company) => setBilling({ ...billing, ruc: company.ruc, name: company.name, address: fiscalAddress(company) })}
                  error={billingErrors.ruc}
                />
                {[
                  ['name', 'Razón social *', { placeholder: 'Se completa con el RUC' }],
                  ['address', 'Dirección fiscal *', {}],
                ].map(([key, label, props]) => (
                  <label key={key} className="field">
                    <span>{label}</span>
                    <input value={billing[key]} onChange={(e) => setBilling({ ...billing, [key]: e.target.value })} {...props} />
                    {billingErrors[key] && <small className="text-danger">{billingErrors[key]}</small>}
                  </label>
                ))}
              </div>
            )}
          </section>
        </div>
        {summary}
      </div>
    </div>
  )
}
