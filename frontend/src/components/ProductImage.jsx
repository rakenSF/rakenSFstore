import { iconForCategory } from '../config/store'
import Icon from './Icon'

/** Foto del producto o, si aún no tiene, una ilustración según su categoría. */
export default function ProductImage({ src, alt = '', category, size = 'md', loading = 'lazy' }) {
  if (src) return <img src={src} alt={alt} loading={loading} />

  return (
    <div className={`product-placeholder product-placeholder-${size}`} role="img" aria-label={alt || 'Producto sin foto'}>
      <Icon name={iconForCategory(category)} size={size === 'sm' ? 28 : size === 'lg' ? 120 : 64} />
    </div>
  )
}
