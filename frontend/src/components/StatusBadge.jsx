import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, SHIPMENT_STATUS_LABELS } from '../utils/format'

const LABELS = { order: ORDER_STATUS_LABELS, payment: PAYMENT_STATUS_LABELS, shipment: SHIPMENT_STATUS_LABELS }

export default function StatusBadge({ status, kind = 'order' }) {
  return <span className={`badge badge-${status}`}>{LABELS[kind][status] ?? status}</span>
}
