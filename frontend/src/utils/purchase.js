/** Importes de una línea de compra (mismo cálculo que el backend, estilo Odoo). */
export function lineAmounts({ quantity, unit_cost, discount_percent, tax_rate }) {
  const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100
  const gross = round(Number(quantity || 0) * Number(unit_cost || 0))
  const discount = round((gross * Number(discount_percent || 0)) / 100)
  const subtotal = round(gross - discount)
  const tax = round((subtotal * Number(tax_rate || 0)) / 100)
  return { gross, discount, subtotal, tax, total: round(subtotal + tax) }
}

export const TAX_OPTIONS = [
  { value: 18, label: 'IGV 18%' },
  { value: 0, label: 'Exonerado / Inafecto' },
]

export const PURCHASE_DOC_TYPES = { factura: 'Factura', boleta: 'Boleta', otro: 'Otro' }
