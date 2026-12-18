import useApi from './useApi'

/**
 * Productos sugeridos: primero los de la subcategoría y, si no alcanzan, se completa con la
 * categoría principal (o los más vendidos de la tienda). Excluye los ids indicados.
 */
export default function useSuggestedProducts({ category, parent, exclude = [], count = 4 }) {
  const params = { per_page: count + exclude.length + 4, sort: 'best_selling' }
  const primary = useApi(category ? '/products' : null, { ...params, category })
  const fallback = useApi('/products', parent ? { ...params, category: parent } : params)

  const seen = new Set(exclude)
  const items = []
  for (const p of [...(primary.data?.data ?? []), ...(fallback.data?.data ?? [])]) {
    if (seen.has(p.id)) continue
    seen.add(p.id)
    items.push(p)
    if (items.length === count) break
  }

  return { items, loading: primary.loading || fallback.loading }
}
