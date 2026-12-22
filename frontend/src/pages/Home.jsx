import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert'
import BannerCarousel from '../components/BannerCarousel'
import Icon from '../components/Icon'
import Loader from '../components/Loader'
import ProductCard from '../components/ProductCard'
import { BENEFITS, HERO_FEATURES, HERO_SLIDES, PROMO_BANNER, iconForCategory } from '../config/store'
import useApi from '../hooks/useApi'

const SLIDE_MS = 6000

function HeroCarousel({ images }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const total = HERO_SLIDES.length
  const go = (step) => setIndex((i) => (i + step + total) % total)

  useEffect(() => {
    if (paused) return
    const id = setInterval(() => setIndex((i) => (i + 1) % total), SLIDE_MS)
    return () => clearInterval(id)
  }, [paused, total])

  const slide = HERO_SLIDES[index]
  const image = images[index]
  const [line1, line2, highlight] = slide.title

  return (
    <section
      className="hero"
      aria-roledescription="carrusel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="hero-content" key={index}>
        <h1>
          {line1}
          <br />
          {line2}
          <span className="hero-highlight">{highlight}</span>
        </h1>
        <p>{slide.subtitle}</p>
        <Link to={slide.cta.to} className="btn btn-lg btn-pill">
          {slide.cta.label} <Icon name="arrowRight" size={20} />
        </Link>
      </div>

      <div className="hero-visual" key={`img-${index}`}>
        {image ? <img src={image} alt="" /> : <Icon name={slide.icon} size={150} />}
      </div>

      <ul className="hero-features">
        {HERO_FEATURES.map((f) => (
          <li key={f.title}>
            <Icon name={f.icon} size={34} />
            <span>
              <strong>{f.title}</strong>
              <br />
              {f.text}
            </span>
          </li>
        ))}
      </ul>

      <button type="button" className="hero-arrow hero-prev" onClick={() => go(-1)} aria-label="Anterior">
        <Icon name="chevronLeft" size={32} />
      </button>
      <button type="button" className="hero-arrow hero-next" onClick={() => go(1)} aria-label="Siguiente">
        <Icon name="chevronRight" size={32} />
      </button>

      <div className="hero-dots">
        {HERO_SLIDES.map((s, i) => (
          <button
            key={s.cta.to}
            type="button"
            className={i === index ? 'active' : ''}
            onClick={() => setIndex(i)}
            aria-label={`Ir a la diapositiva ${i + 1}`}
          />
        ))}
      </div>
    </section>
  )
}

function CategoryTile({ category }) {
  // Sin imagen propia, se usa la foto del producto más vendido de la categoría (si tiene).
  const sample = useApi(category.image ? null : '/products', { category: category.slug, per_page: 1, sort: 'best_selling' })
  // Prioridad: imagen subida en Panel admin → Banners; si no, foto de un producto; si no, ícono.
  const image = category.image ?? sample.data?.data?.[0]?.image

  return (
    <Link to={`/catalogo?category=${category.slug}`} className={`cat-tile${category.image ? ' has-photo' : ''}`}>
      <span className="cat-tile-img">
        {image ? <img src={image} alt="" loading="lazy" /> : <Icon name={iconForCategory(category.slug)} size={44} />}
      </span>
      <span className="cat-tile-name">{category.name}</span>
      <span className="cat-tile-arrow">
        <Icon name="chevronRight" size={16} />
      </span>
    </Link>
  )
}

function PromoBanner() {
  if (PROMO_BANNER.fullImage) {
    const [width, height] = PROMO_BANNER.fullImageSize ?? [2048, 768]
    return (
      <Link to={PROMO_BANNER.cta.to} className={`promo-full${width / height > 4 ? ' promo-slim' : ''}`} aria-label={`${PROMO_BANNER.title}: ${PROMO_BANNER.subtitle}`}>
        <img
          src={PROMO_BANNER.fullImage}
          srcSet={PROMO_BANNER.fullImageMobile ? `${PROMO_BANNER.fullImageMobile} ${width / 2}w, ${PROMO_BANNER.fullImage} ${width}w` : undefined}
          sizes="(max-width: 1360px) 100vw, 1290px"
          width={width}
          height={height}
          alt={`${PROMO_BANNER.title}: ${PROMO_BANNER.subtitle}`}
          style={{ aspectRatio: `${width} / ${height}` }}
          loading="lazy"
          decoding="async"
        />
        {PROMO_BANNER.fullImageButton && (
          <span className="promo-full-cta">
            {PROMO_BANNER.cta.label} <Icon name="arrowRight" size={18} />
          </span>
        )}
      </Link>
    )
  }

  return (
    <section className="promo">
      <div className="promo-brand">
        <strong>{PROMO_BANNER.title}</strong>
        <span>{PROMO_BANNER.subtitle}</span>
      </div>
      <Link to={PROMO_BANNER.cta.to} className="btn btn-pill promo-cta">
        {PROMO_BANNER.cta.label} <Icon name="arrowRight" size={18} />
      </Link>
      {PROMO_BANNER.image && <img className="promo-image" src={PROMO_BANNER.image} alt="" loading="lazy" />}
      <ul className="promo-features">
        {PROMO_BANNER.features.map((f) => (
          <li key={f.text}>
            <Icon name={f.icon} size={30} />
            <span>{f.text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ProductRow({ eyebrow, title, params, link }) {
  const products = useApi('/products', params)

  return (
    <section className="section">
      <div className="section-head section-title">
        <div>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
        </div>
        <Link to={link}>
          Ver todos <Icon name="arrowRight" size={16} />
        </Link>
      </div>
      <Alert>{products.error}</Alert>
      {products.loading ? (
        <Loader />
      ) : (
        <div className="grid grid-4">
          {products.data?.data.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  )
}

export default function Home() {
  const categories = useApi('/categories')
  const featured = useApi('/products', { per_page: 3, sort: 'best_selling', in_stock: 1 })
  const heroImages = (featured.data?.data ?? []).map((p) => p.image)
  // Banners subidos en Panel admin → Banners. Sin banners, se usa el diseño por defecto.
  const banners = useApi('/banners')
  const heroBanners = (banners.data ?? []).filter((b) => b.placement === 'hero')
  const stripBanners = (banners.data ?? []).filter((b) => b.placement === 'strip')

  return (
    <div className="home">
      {banners.loading ? (
        <div className="hero-skeleton" aria-hidden="true" />
      ) : heroBanners.length > 0 ? (
        <BannerCarousel banners={heroBanners} variant="hero" />
      ) : (
        <HeroCarousel images={heroImages} />
      )}

      {categories.data?.length > 0 && (
        <section className="cat-tiles" aria-label="Categorías">
          {categories.data.map((c) => (
            <CategoryTile key={c.id} category={c} />
          ))}
        </section>
      )}

      {!banners.loading && (stripBanners.length > 0 ? <BannerCarousel banners={stripBanners} variant="strip" /> : <PromoBanner />)}

      <ProductRow
        eyebrow="Lo que más eligen nuestros clientes"
        title="Más vendidos"
        params={{ per_page: 4, sort: 'best_selling', in_stock: 1 }}
        link="/catalogo?sort=best_selling"
      />

      <ProductRow
        eyebrow="Precios especiales por tiempo limitado"
        title="Ofertas de la semana"
        params={{ per_page: 4, on_sale: 1, in_stock: 1 }}
        link="/catalogo?on_sale=1"
      />

      <section className="benefits" aria-label="Beneficios">
        {BENEFITS.map((b) => (
          <div key={b.title} className="benefit">
            <Icon name={b.icon} size={36} />
            <span>
              <strong>{b.title}</strong>
              <br />
              {b.text}
            </span>
          </div>
        ))}
      </section>
    </div>
  )
}
