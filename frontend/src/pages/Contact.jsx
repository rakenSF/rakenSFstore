import Icon from '../components/Icon'
import { CONTACT, FAQ, WHATSAPP_MESSAGE, WHATSAPP_NUMBER } from '../config/store'

export default function Contact() {
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`

  return (
    <section className="section">
      <header className="catalog-banner">
        <div>
          <h1>Contáctanos</h1>
          <p>Estamos para ayudarte a elegir el producto ideal.</p>
        </div>
        <Icon name="headset" size={110} className="catalog-banner-icon" />
      </header>

      <div className="contact-grid">
        <a className="contact-card contact-whatsapp" href={whatsappUrl} target="_blank" rel="noreferrer">
          <Icon name="whatsapp" size={32} />
          <strong>WhatsApp</strong>
          <span>{CONTACT.whatsapp}</span>
        </a>
        <div className="contact-card">
          <Icon name="phone" size={28} />
          <strong>Teléfono</strong>
          <span>{CONTACT.phone}</span>
        </div>
        <div className="contact-card">
          <Icon name="mail" size={28} />
          <strong>Correo</strong>
          <span>{CONTACT.email}</span>
        </div>
        <div className="contact-card">
          <Icon name="pin" size={28} />
          <strong>Dirección</strong>
          <span>{CONTACT.address}</span>
        </div>
        <div className="contact-card">
          <Icon name="clock" size={28} />
          <strong>Horario</strong>
          <span>{CONTACT.hours}</span>
        </div>
      </div>

      <h2 id="preguntas" className="faq-title">
        Preguntas frecuentes
      </h2>
      <div className="faq card">
        {FAQ.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
