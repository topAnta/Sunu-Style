import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, ImagePlus, LoaderCircle, Store, Trash2, UserCheck, UserX } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { publicImageUrl, removeStorageFiles } from './lib/images'
import SellerDashboard from './SellerDashboard'

type AdminProduct = {
  id: string; name_fr: string; price_xof: number; status: string; seller_id: string; created_at: string
  category: { name_fr: string } | null
  product_images: { storage_path: string }[]
}
type AdminSeller = { id: string; email: string; display_name: string; whatsapp_number: string | null; is_active: boolean; role: 'seller' | 'admin'; product_count: number; published_count: number }

export default function AdminDashboard({ user, onClose }: { user: User; onClose: () => void }) {
  const [tab, setTab] = useState<'products' | 'sellers'>('products')
  const [ownShop, setOwnShop] = useState(false)
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [sellers, setSellers] = useState<AdminSeller[]>([])
  const [sellerFilter, setSellerFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  const sellerName = useMemo(() => Object.fromEntries(sellers.map(s => [s.id, s.display_name || s.email])), [sellers])
  const visible = sellerFilter === 'all' ? products : products.filter(p => p.seller_id === sellerFilter)

  async function load() {
    if (!supabase) return
    setLoading(true)
    const [{ data: productData, error: productError }, { data: sellerData, error: sellerError }] = await Promise.all([
      supabase.from('products').select('id,name_fr,price_xof,status,seller_id,created_at,category:categories(name_fr),product_images(storage_path)').order('created_at', { ascending: false }),
      supabase.rpc('admin_list_sellers')
    ])
    if (productError || sellerError) setMessage('Chargement incomplet. As-tu exécuté la migration 202611210002_direct_publish.sql ?')
    setProducts((productData ?? []) as unknown as AdminProduct[])
    setSellers((sellerData ?? []) as AdminSeller[])
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  async function toggleProduct(product: AdminProduct) {
    if (!supabase) return
    const hide = product.status === 'published'
    const { error } = await supabase.from('products').update({ status: hide ? 'draft' : 'published', moderation_note: hide ? 'Masqué par l’administratrice.' : null }).eq('id', product.id)
    if (error) setMessage('Changement impossible.')
    else await load()
  }

  async function deleteProduct(product: AdminProduct) {
    if (!supabase || !window.confirm(`Supprimer définitivement « ${product.name_fr} » (${sellerName[product.seller_id] ?? 'vendeur'}) ? Cette action est irréversible.`)) return
    const { error } = await supabase.from('products').delete().eq('id', product.id)
    if (error) { setMessage('Suppression impossible.'); return }
    await removeStorageFiles(product.product_images.map(i => i.storage_path))
    await load()
  }

  async function toggleSeller(seller: AdminSeller) {
    if (!supabase) return
    const verb = seller.is_active ? 'Désactiver' : 'Réactiver'
    if (!window.confirm(`${verb} ${seller.display_name || seller.email} ? ${seller.is_active ? 'Ses produits disparaîtront du site.' : 'Ses produits en ligne réapparaîtront.'}`)) return
    const { error } = await supabase.rpc('admin_set_seller_active', { target: seller.id, active: !seller.is_active })
    if (error) setMessage(error.message)
    else await load()
  }

  if (ownShop) return <SellerDashboard user={user} onClose={() => { setOwnShop(false); void load() }} backLabel="Retour à l’administration"/>

  return <div className="workspace-backdrop">
    <section className="seller-workspace">
      <aside className="workspace-sidebar">
        <button className="workspace-back" onClick={onClose}><ArrowLeft size={17}/>Retour à la boutique</button>
        <div className="workspace-brand"><span className="brand-mark">S</span><span>SUNU <b>STYLE</b><small>ADMINISTRATION</small></span></div>
        <p>Les vendeurs publient directement. Ici, tu peux masquer un article, le supprimer ou désactiver un compte.</p>
      </aside>
      <main className="workspace-main">
        <div className="workspace-tabs"><button className={tab === 'products' ? 'active' : ''} onClick={() => setTab('products')}>Tous les produits</button><button className={tab === 'sellers' ? 'active' : ''} onClick={() => setTab('sellers')}>Vendeurs</button></div>
        <header className="workspace-header"><div><span className="eyebrow"><i/>ADMINISTRATION</span><h1>{tab === 'products' ? 'Produits' : 'Vendeurs'}</h1></div><button className="button primary" onClick={() => setOwnShop(true)}><Store size={17}/>Ma propre boutique</button></header>
        <section className="seller-stats"><div><small>Vendeurs actifs</small><b>{sellers.filter(s => s.is_active).length}</b></div><div><small>Produits en ligne</small><b>{products.filter(p => p.status === 'published').length}</b></div><div><small>Sans WhatsApp</small><b>{sellers.filter(s => !s.whatsapp_number).length}</b></div></section>
        {message && <p className="workspace-message">{message}</p>}
        {loading ? <div className="workspace-loading"><LoaderCircle size={24}/>Chargement…</div> : tab === 'products' ? <>
          <div className="admin-filter"><label>Vendeur <select value={sellerFilter} onChange={e => setSellerFilter(e.target.value)}><option value="all">Tous ({products.length})</option>{sellers.map(s => <option key={s.id} value={s.id}>{s.display_name || s.email} ({s.product_count})</option>)}</select></label></div>
          {visible.length === 0 ? <section className="seller-empty"><h2>Aucun produit</h2><p>Les produits ajoutés par la famille apparaîtront ici.</p></section> :
          <section className="seller-products">{visible.map(product => <article key={product.id} className="seller-product"><div className="seller-product-image">{product.product_images[0] ? <img src={publicImageUrl(product.product_images[0].storage_path)} alt=""/> : <ImagePlus size={23}/>}</div><div className="seller-product-copy"><div className="seller-product-top"><span className={`status status-${product.status === 'published' ? 'published' : 'draft'}`}>{product.status === 'published' ? 'En ligne' : 'Masqué'}</span><small>{product.category?.name_fr}</small></div><h2>{product.name_fr}</h2><p>{product.price_xof.toLocaleString('fr-FR')} FCFA · <b>{sellerName[product.seller_id] ?? 'Vendeur'}</b></p><div className="seller-actions"><button onClick={() => void toggleProduct(product)}>{product.status === 'published' ? <><EyeOff size={14}/>Masquer</> : <><Eye size={14}/>Remettre en ligne</>}</button><button className="danger-button" onClick={() => void deleteProduct(product)}><Trash2 size={14}/>Supprimer</button></div></div></article>)}</section>}
        </> : <>
          <section className="seller-list">{sellers.map(seller => <article key={seller.id} className={seller.is_active ? 'seller-row' : 'seller-row inactive'}>
            <div><h2>{seller.display_name || <em>Nom de boutique à compléter</em>} {seller.role === 'admin' && <span className="status status-published">Admin</span>}</h2><p>{seller.email}</p><p>{seller.whatsapp_number ? `WhatsApp : ${seller.whatsapp_number}` : <span className="warn">WhatsApp manquant : les clients ne peuvent pas commander</span>}</p></div>
            <div className="seller-row-meta"><b>{seller.published_count}</b><small>en ligne / {seller.product_count}</small></div>
            {seller.id !== user.id && <button className={seller.is_active ? 'danger-button' : ''} onClick={() => void toggleSeller(seller)}>{seller.is_active ? <><UserX size={15}/>Désactiver</> : <><UserCheck size={15}/>Réactiver</>}</button>}
          </article>)}</section>
          <div className="admin-help"><b>Ajouter un membre de la famille</b><ol><li>Supabase → <i>Authentication</i> → <i>Users</i> → <i>Invite user</i>, puis entre son adresse courriel.</li><li>Il reçoit un lien, choisit son mot de passe, puis se connecte sur le site avec « Connexion ».</li><li>Il complète « Ma boutique » (nom + WhatsApp) avant d’ajouter ses produits.</li></ol></div>
        </>}
      </main>
    </section>
  </div>
}
