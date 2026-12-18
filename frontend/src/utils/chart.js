/** Series del gráfico de ventas: el color sale de variables CSS (validadas para daltonismo). */
export const SALES_SERIES = [
  { key: 'web', label: 'Web', color: 'var(--series-web)' },
  { key: 'tienda', label: 'Tienda física', color: 'var(--series-store)' },
]

/** Fecha local a partir de 'YYYY-MM-DD' (sin el desfase de zona horaria de new Date(string)). */
export const parseDay = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Primera letra en mayúscula: «viernes, 18 de diciembre» → «Viernes, 18 de diciembre». */
export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

/** «1 venta», «3 ventas». */
export const plural = (n, singular, pluralForm = `${singular}s`) => `${n} ${n === 1 ? singular : pluralForm}`
