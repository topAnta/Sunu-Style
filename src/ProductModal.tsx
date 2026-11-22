import { useEffect, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, ShoppingBag, X } from 'lucide-react'
import type { Product } from './types'
import { publicImageUrl } from './lib/images'

type Props = {
  product: Product
  categoryName?: string
  orderLink?: string
  lang: 'fr' | 'wo'
  whatsappLabel: string
  noPhoneLabel: string
  onClose: () => void
}

export default function ProductModal({ product, categoryName, orderLink, lang, whatsappLabel, noPhoneLabel, onClose }: Props) {
  const images = product.images ?? []
  const [index, setIndex] = useState(0)
  const current = images[index]
  const name = lang === 'wo' && product.name_wo ? product.name_wo : product.name_fr
  const description = lang === 'wo' && product.description_wo ? product.description_wo : product.description_fr

  function go(step: number) {
    if (images.length < 2) return
    setIndex(i => (i + step + images.length) % images.length)
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight') go(1)
      if (event.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous }
  }, [images.length])

  return <div className="modal-backdrop product-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <section className="product-modal" role="dialog" aria-modal="true" aria-label={name}>
      <button className="modal-close product-modal-close" onClick={onClose} aria-label="Fermer"><X size={22}/></button>
      <div className="product-modal-gallery">
        <div className="product-modal-main">
          {current ? <img src={publicImageUrl(current.storage_path)} alt={current.alt_text ?? name}/> : <span className="photo-placeholder"><ShoppingBag size={40}/></span>}
          {images.length > 1 && <>
            <button className="gallery-arrow prev" onClick={() => go(-1)} aria-label="Photo précédente"><ChevronLeft size={22}/></button>
            <button className="gallery-arrow next" onClick={() => go(1)} aria-label="Photo suivante"><ChevronRight size={22}/></button>
            <span className="gallery-count">{index + 1} / {images.length}</span>
          </>}
        </div>
        {images.length > 1 && <div className="product-modal-thumbs">{images.map((image, i) =>
          <button key={image.storage_path} className={i === index ? 'active' : ''} onClick={() => setIndex(i)} aria-label={`Voir la photo ${i + 1}`}><img src={publicImageUrl(image.storage_path)} alt=""/></button>)}</div>}
      </div>
      <div className="product-modal-info">
        {categoryName && <span className="product-modal-cat">{categoryName}</span>}
        <h2>{name}</h2>
        <b className="product-modal-price">{product.price_xof.toLocaleString('fr-FR')} <small>FCFA</small></b>
        {description && <p>{description}</p>}
        <div className="product-modal-seller"><span>{(product.seller?.display_name || 'B').charAt(0).toUpperCase()}</span><div><b>{product.seller?.display_name || 'Boutique partenaire'}</b><small>Commande directe sur WhatsApp</small></div></div>
        {orderLink ? <a className="product-modal-order" href={orderLink} target="_blank" rel="noreferrer">{whatsappLabel}<ArrowRight size={18}/></a> : <span className="product-modal-order disabled">{noPhoneLabel}</span>}
      </div>
    </section>
  </div>
}
