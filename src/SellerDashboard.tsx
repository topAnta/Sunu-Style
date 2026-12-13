import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, ArrowLeft, Check, Eye, EyeOff, ImagePlus, LoaderCircle, PackagePlus, Pencil, Plus, Store, Trash2, X } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { publicImageUrl, removeStorageFiles, shrinkImage } from './lib/images'
import type { Category } from './types'

type ProductStatus = 'draft' | 'pending' | 'published' | 'rejected'
type SellerImage = { id: string; storage_path: string; alt_text: string | null }
type SellerProduct = {
  id: string
  name_fr: string
  description_fr: string
  price_xof: number
  category_id: string
  status: ProductStatus
  moderation_note: string | null
  product_images: SellerImage[]
}

type ProductForm = { name: string; description: string; price: string; categoryId: string; publish: boolean }
const emptyForm: ProductForm = { name: '', description: '', price: '', categoryId: '', publish: true }
const statusLabel: Record<ProductStatus, string> = { draft: 'Masqué', pending: 'Masqué', published: 'En ligne', rejected: 'Masqué' }
const PHONE_RE = /^\+[1-9][0-9]{7,14}$/

export function normalizePhone(value: string) {
  const compact = value.replace(/[\s().-]/g, '')
  if (compact.startsWith('00')) return `+${compact.slice(2)}`
  if (/^[0-9]{9}$/.test(compact) && compact.startsWith('7')) return `+221${compact}` // numéro sénégalais sans indicatif
  return compact
}

export default function SellerDashboard({ user, onClose, backLabel = 'Retour à la boutique' }: { user: User; onClose: () => void; backLabel?: string }) {
  const [tab, setTab] = useState<'products' | 'shop'>('products')
  const [products, setProducts] = useState<SellerProduct[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [shop, setShop] = useState({ displayName: '', whatsapp: '' })
  const [shopSaved, setShopSaved] = useState({ displayName: '', whatsapp: '' })
  const [loading, setLoading] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<SellerProduct | null>(null)
  const [form, setForm] = useState<ProductForm>(emptyForm)
  const [files, setFiles] = useState<File[]>([])
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const totals = useMemo(() => ({ total: products.length, hidden: products.filter(p => p.status !== 'published').length, published: products.filter(p => p.status === 'published').length }), [products])
  const missingContact = !loading && (!shopSaved.whatsapp || !shopSaved.displayName)

  async function load() {
    if (!supabase) return
    setLoading(true)
    const [{ data: categoryData }, { data: productData, error }, { data: sellerData }] = await Promise.all([
      supabase.from('categories').select('id,name_fr,name_wo,slug').eq('is_active', true).order('sort_order'),
      supabase.from('products').select('id,name_fr,description_fr,price_xof,category_id,status,moderation_note,product_images(id,storage_path,alt_text)').eq('seller_id', user.id).order('created_at', { ascending: false }),
      supabase.from('sellers').select('display_name,whatsapp_number').eq('id', user.id).maybeSingle()
    ])
    if (categoryData) setCategories(categoryData)
    if (error) setMessage('Impossible de charger tes produits pour le moment.')
    else setProducts((productData ?? []) as SellerProduct[])
    const saved = { displayName: sellerData?.display_name ?? '', whatsapp: sellerData?.whatsapp_number ?? '' }
    setShop(saved); setShopSaved(saved)
    setLoading(false)
  }

  useEffect(() => { void load() }, [user.id])

  function openCreate() {
    setEditing(null); setForm(emptyForm); setFiles([]); setMessage(''); setEditorOpen(true)
  }

  function openEdit(product: SellerProduct) {
    setEditing(product)
    setForm({ name: product.name_fr, description: product.description_fr, price: String(product.price_xof), categoryId: product.category_id, publish: product.status === 'published' })
    setFiles([]); setMessage(''); setEditorOpen(true)
  }

  async function uploadFiles(productId: string) {
    if (!supabase || files.length === 0) return
    for (const file of files) {
      const blob = await shrinkImage(file)
      const storagePath = `${user.id}/${productId}/${crypto.randomUUID()}.jpg`
      const { error: uploadError } = await supabase.storage.from('product-images').upload(storagePath, blob, { contentType: blob.type || 'image/jpeg', upsert: false })
      if (uploadError) throw uploadError
      const { error: imageError } = await supabase.from('product_images').insert({ product_id: productId, storage_path: storagePath, alt_text: form.name.trim() })
      if (imageError) throw imageError
    }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    const price = Number(form.price)
    if (!form.categoryId || !form.name.trim() || !Number.isInteger(price) || price <= 0) { setMessage('Complète le nom, la catégorie et un prix positif en dollars ($).'); return }
    if (!editing && files.length === 0 && form.publish) { setMessage('Ajoute au moins une photo avant de mettre le produit en ligne.'); return }
    setSaving(true); setMessage('')
    const status = form.publish ? 'published' : 'draft'
    const fields = { name_fr: form.name.trim(), description_fr: form.description.trim(), price_xof: price, category_id: form.categoryId, status }
    try {
      let productId = editing?.id
      if (editing) {
        const { error } = await supabase.from('products').update({ ...fields, moderation_note: null }).eq('id', editing.id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('products').insert({ seller_id: user.id, ...fields }).select('id').single()
        if (error || !data) throw error ?? new Error('Produit introuvable après création.')
        productId = data.id
      }
      await uploadFiles(productId!)
      setEditorOpen(false); setFiles([])
      await load()
    } catch {
      setMessage('Enregistrement impossible. Vérifie ta connexion et réessaie.')
    } finally { setSaving(false) }
  }

  async function removeImage(image: SellerImage) {
    if (!supabase || !editing || !window.confirm('Retirer cette photo ?')) return
    const { error } = await supabase.from('product_images').delete().eq('id', image.id)
    if (error) { setMessage('Photo non supprimée. Réessaie.'); return }
    await removeStorageFiles([image.storage_path])
    const remaining = editing.product_images.filter(i => i.id !== image.id)
    setEditing({ ...editing, product_images: remaining })
    setProducts(list => list.map(p => p.id === editing.id ? { ...p, product_images: remaining } : p))
  }

  async function toggleVisibility(product: SellerProduct) {
    if (!supabase) return
    const status = product.status === 'published' ? 'draft' : 'published'
    if (status === 'published' && missingContact) { setMessage('Ajoute ton nom de boutique et ton WhatsApp dans « Ma boutique » pour que les clients puissent te contacter.'); setTab('shop'); return }
    const { error } = await supabase.from('products').update({ status, moderation_note: null }).eq('id', product.id)
    if (error) setMessage('Le changement n’a pas pu être enregistré.')
    else await load()
  }

  async function deleteProduct(product: SellerProduct) {
    if (!supabase || !window.confirm(`Supprimer définitivement « ${product.name_fr} » et ses photos ?`)) return
    const { error } = await supabase.from('products').delete().eq('id', product.id)
    if (error) { setMessage('Ce produit n’a pas pu être supprimé.'); return }
    await removeStorageFiles(product.product_images.map(i => i.storage_path))
    await load()
  }

  async function saveShop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    const whatsapp = normalizePhone(shop.whatsapp)
    if (!shop.displayName.trim()) { setMessage('Indique le nom de ta boutique.'); return }
    if (!PHONE_RE.test(whatsapp)) { setMessage('Numéro WhatsApp invalide. Exemple : +221 77 123 45 67'); return }
    setSaving(true); setMessage('')
    const { error } = await supabase.from('sellers').update({ display_name: shop.displayName.trim(), whatsapp_number: whatsapp }).eq('id', user.id)
    setSaving(false)
    if (error) { setMessage('Enregistrement impossible. Réessaie.'); return }
    const saved = { displayName: shop.displayName.trim(), whatsapp }
    setShop(saved); setShopSaved(saved)
    setMessage('Ta boutique est à jour.')
  }

  const testLink = PHONE_RE.test(normalizePhone(shop.whatsapp)) ? `https://wa.me/${normalizePhone(shop.whatsapp).slice(1)}?text=${encodeURIComponent('Test SUNU STYLE')}` : ''

  return <div className="workspace-backdrop">
    <section className="seller-workspace">
      <aside className="workspace-sidebar">
        <button className="workspace-back" onClick={onClose}><ArrowLeft size={17}/>{backLabel}</button>
        <div className="workspace-brand"><span className="brand-mark">S</span><span>SUNU <b>STYLE</b><small>ESPACE VENDEUR</small></span></div>
        <p>Tes produits sont publiés tout de suite. Les clients te contactent directement sur WhatsApp.</p>
      </aside>
      <main className="workspace-main">
        <div className="workspace-tabs"><button className={tab === 'products' ? 'active' : ''} onClick={() => { setTab('products'); setMessage('') }}>Mes produits</button><button className={tab === 'shop' ? 'active' : ''} onClick={() => { setTab('shop'); setMessage('') }}>Ma boutique {missingContact && <i className="tab-dot"/>}</button></div>
        {tab === 'products' ? <>
          <header className="workspace-header"><div><span className="eyebrow"><i/>ESPACE VENDEUR</span><h1>Mes produits</h1></div><button className="button primary" onClick={openCreate}><Plus size={17}/>Ajouter un produit</button></header>
          {missingContact && <button className="workspace-alert" onClick={() => setTab('shop')}><AlertTriangle size={16}/>Ajoute ton nom de boutique et ton numéro WhatsApp : sans eux, les clients ne peuvent pas commander.</button>}
          <section className="seller-stats"><div><small>Produits</small><b>{totals.total}</b></div><div><small>En ligne</small><b>{totals.published}</b></div><div><small>Masqués</small><b>{totals.hidden}</b></div></section>
          {message && !editorOpen && <p className="workspace-message">{message}</p>}
          {loading ? <div className="workspace-loading"><LoaderCircle size={24}/>Chargement…</div> : products.length === 0 ? <section className="seller-empty"><PackagePlus size={32}/><h2>Ta boutique est prête.</h2><p>Ajoute ton premier produit avec une photo et un prix. Il apparaîtra tout de suite sur le site.</p><button className="button primary" onClick={openCreate}>Ajouter un produit <Plus size={16}/></button></section> : <section className="seller-products">{products.map(product => <article key={product.id} className="seller-product"><div className="seller-product-image">{product.product_images[0] ? <img src={publicImageUrl(product.product_images[0].storage_path)} alt={product.product_images[0].alt_text ?? product.name_fr}/> : <ImagePlus size={23}/>}</div><div className="seller-product-copy"><div className="seller-product-top"><span className={`status status-${product.status === 'published' ? 'published' : 'draft'}`}>{statusLabel[product.status]}</span><small>{categories.find(category => category.id === product.category_id)?.name_fr}</small></div><h2>{product.name_fr}</h2><p>{product.price_xof.toLocaleString('fr-CA')} $</p>{product.moderation_note && <div className="moderation-note">{product.moderation_note}</div>}<div className="seller-actions"><button onClick={() => openEdit(product)}><Pencil size={14}/>Modifier</button><button onClick={() => void toggleVisibility(product)}>{product.status === 'published' ? <><EyeOff size={14}/>Masquer</> : <><Eye size={14}/>Mettre en ligne</>}</button><button className="danger-button" onClick={() => void deleteProduct(product)} aria-label={`Supprimer ${product.name_fr}`}><Trash2 size={14}/>Supprimer</button></div></div></article>)}</section>}
        </> : <>
          <header className="workspace-header"><div><span className="eyebrow"><i/>ESPACE VENDEUR</span><h1>Ma boutique</h1></div></header>
          <form className="shop-form" onSubmit={saveShop}>
            <Store size={26}/>
            <label>Nom de ta boutique <small>Visible par les clients sur chaque produit</small><input required value={shop.displayName} onChange={e => setShop({ ...shop, displayName: e.target.value })} placeholder="Ex. Boutique Awa"/></label>
            <label>Numéro WhatsApp <small>Avec l’indicatif du pays. Les commandes arriveront sur ce numéro.</small><input required inputMode="tel" value={shop.whatsapp} onChange={e => setShop({ ...shop, whatsapp: e.target.value })} placeholder="+221 77 123 45 67"/></label>
            {testLink && <a className="text-link" href={testLink} target="_blank" rel="noreferrer">Tester ce numéro sur WhatsApp →</a>}
            {message && <p className="workspace-message">{message}</p>}
            <button className="button primary editor-submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer ma boutique'}<Check size={16}/></button>
          </form>
        </>}
      </main>
      {editorOpen && <div className="editor-backdrop"><section className="product-editor"><button className="modal-close" onClick={() => setEditorOpen(false)} aria-label="Fermer"><X size={19}/></button><span className="eyebrow"><i/>MES PRODUITS</span><h2>{editing ? 'Modifier le produit' : 'Nouveau produit'}</h2><form onSubmit={saveProduct}>
        <label>Nom du produit en français<input required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="Ex. Robe longue en wax"/></label>
        <label>Catégorie<select required value={form.categoryId} onChange={event => setForm({ ...form, categoryId: event.target.value })}><option value="">Choisir une catégorie</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name_fr}</option>)}</select></label>
        <label>Prix en dollars ($)<input required type="number" min="1" step="1" value={form.price} onChange={event => setForm({ ...form, price: event.target.value })} placeholder="Ex. 25"/></label>
        <label>Description en français<textarea value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="Taille, matière, couleur…" rows={4}/></label>
        {editing && editing.product_images.length > 0 && <div className="editor-photos">{editing.product_images.map(image => <div key={image.id}><img src={publicImageUrl(image.storage_path)} alt=""/><button type="button" onClick={() => void removeImage(image)} aria-label="Retirer la photo"><X size={13}/></button></div>)}</div>}
        <label>{editing ? 'Ajouter des photos' : 'Photos'} <small>JPG, PNG ou WebP · réduites automatiquement</small><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => setFiles(Array.from(event.target.files ?? []))}/></label>
        {files.length > 0 && <p className="file-count"><Check size={14}/>{files.length} photo(s) prête(s)</p>}
        <label className="publish-toggle"><input type="checkbox" checked={form.publish} onChange={e => setForm({ ...form, publish: e.target.checked })}/>Mettre en ligne tout de suite</label>
        {message && <p className="workspace-message">{message}</p>}
        <button className="button primary editor-submit" disabled={saving}>{saving ? 'Enregistrement…' : editing ? 'Enregistrer les modifications' : form.publish ? 'Publier le produit' : 'Enregistrer sans publier'}<Plus size={16}/></button>
      </form></section></div>}
    </section>
  </div>
}
