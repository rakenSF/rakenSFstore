import api from '../api/client'

export const EMPTY_ADDRESS = {
  recipient: '',
  document_number: '',
  street: '',
  reference: '',
  department: 'Lima',
  province: '',
  district: '',
  phone: '',
}

const FIELDS = Object.keys(EMPTY_ADDRESS)

/** Guarda (crea o actualiza) una dirección y devuelve la respuesta de la API. */
export function saveAddress(form, id) {
  const payload = Object.fromEntries(FIELDS.map((k) => [k, form[k] ?? '']))
  return id ? api.put(`/addresses/${id}`, payload) : api.post('/addresses', payload)
}

/** Texto de una línea para mostrar una dirección guardada o la copia de un pedido. */
export function addressLines(a) {
  if (!a) return []
  return [
    [a.recipient, a.document_number && `DNI ${a.document_number}`].filter(Boolean).join(' · '),
    [a.street, a.reference && `(${a.reference})`].filter(Boolean).join(' '),
    [a.district ?? a.city, a.province, a.department].filter(Boolean).join(', '),
    a.phone && `Cel. ${a.phone}`,
  ].filter(Boolean)
}

/** Dirección fiscal completa a partir de la consulta RUC: «AV. X 123 - San Isidro - Lima - Lima». */
export function fiscalAddress(company) {
  if (!company) return ''
  return [company.address, company.district, company.province, company.department].filter(Boolean).join(' - ')
}
