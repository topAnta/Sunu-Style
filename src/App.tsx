import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Search, ShoppingBag, Heart, UserRound, Menu, X, Instagram, Truck, MessageCircle, Sparkles, ChevronDown } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import SellerDashboard from './SellerDashboard'
import AdminDashboard from './AdminDashboard'
import ProductModal from './ProductModal'
import { publicImageUrl } from './lib/images'
import { copy, type Language } from './i18n'
import type { Category, Product } from './types'

const fallbackCategories: Category[] = [
  { id: 'jersey', name_fr: 'Hijabs jersey', name_wo: 'Hijab jersey', slug: 'hijabs-jersey' }, { id: 'mousseline', name_fr: 'Hijabs mousseline', name_wo: 'Hijab mousseline', slug: 'hijabs-mousseline' },
  { id: 'soie', name_fr: 'Soie & satin', name_wo: 'Soie & satin', slug: 'hijabs-soie-satin' }, { id: 'khimars', name_fr: 'Khimars', name_wo: 'Khimar', slug: 'khimars' }, { id: 'accessoires-hijab', name_fr: 'Sous-hijabs & accessoires', name_wo: 'Sous-hijab & accessoires', slug: 'accessoires-hijab' }
]

export default function App() {
  const [lang, setLang] = useState<Language>('fr')
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>(fallbackCategories)
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [maxPrice, setMaxPrice] = useState(300)
  const [menuOpen, setMenuOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(() => window.location.hash.includes('type=invite') || window.location.hash.includes('type=recovery'))
  const [user, setUser] = useState<User | null>(null)
  const [userRole, setUserRole] = useState<'seller' | 'admin' | null>(null)
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [roleError, setRoleError] = useState('')
  const [selected, setSelected] = useState<Product | null>(null)
  const t = copy[lang]
  const [shopOpen, setShopOpen] = useState(false)
  const catName = (c: Category) => lang === 'fr' ? c.name_fr : (c.name_wo ?? c.name_fr)
  const firstImage = (catId: string) => products.find(p => p.category_id === catId && p.images?.[0])?.images?.[0]
  const showcase = products.filter(p => p.images?.[0]).slice(0, 4)
  function openCategory(id: string) { setCategory(id); setMenuOpen(false); setShopOpen(false); document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }) }
  function goTo(id: string) { setMenuOpen(false); setShopOpen(false); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }) }

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      if (event === 'PASSWORD_RECOVERY') setAuthOpen(true)
    })
    void supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!supabase || !user) { setUserRole(null); return }
    setRoleError('')
    void supabase.from('profiles').select('role').eq('id', user.id).maybeSingle().then(({ data, error }) => {
      setUserRole(data?.role ?? null)
      if (error) setRoleError(`Rôle illisible : ${error.message}`)
      else if (!data) setRoleError('Aucun profil trouvé pour ce compte dans la table profiles.')
    })
  }, [user])

  useEffect(() => {
    if (!supabase) return
    const load = async () => {
      const [{ data: cats }, { data: items }] = await Promise.all([
        supabase!.from('categories').select('id,name_fr,name_wo,slug').eq('is_active', true).order('sort_order'),
        supabase!.from('products').select('*,seller:sellers(display_name,whatsapp_number),images:product_images(storage_path,alt_text)').eq('status', 'published').order('created_at', { ascending: false })
      ])
      if (cats?.length) setCategories(cats)
      if (items) setProducts(items as Product[])
    }
    void load()
  }, [])

  const visible = useMemo(() => products.filter(p => (category === 'all' || p.category_id === category) && p.price_xof <= maxPrice && `${p.name_fr} ${p.name_wo ?? ''} ${p.description_fr}`.toLowerCase().includes(query.toLowerCase())), [products, category, maxPrice, query])

  function orderLink(product: Product) {
    const phone = product.seller?.whatsapp_number?.replace(/\D/g, '')
    if (!phone) return undefined
    const message = lang === 'fr' ? `Bonjour, je souhaite commander : ${product.name_fr}.` : `Nanga def, dama bëgg jënd: ${product.name_fr}.`
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
  }

  const accountLabel = user && userRole ? (userRole === 'admin' ? 'Administration' : 'Mon espace') : 'Connexion'
  const openAccount = () => { setMenuOpen(false); if (user && userRole) setWorkspaceOpen(true); else setAuthOpen(true) }
  const fabricTones = ['#1d1517', '#d9b89c', '#1f4a3d', '#e9e2f0']

  return <div className="site-shell ss">
    <div className="ss-topbar"><span>{t.announcement}</span><span className="ss-topbar-sep">|</span><span>{t.topbarRight} ✨</span></div>
    <header className="ss-header">
      <button className="ss-icon ss-burger" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">{menuOpen ? <X/> : <Menu/>}</button>
      <a className="ss-brand" href="#top" onClick={e => { e.preventDefault(); goTo('top') }}><HijabMark/><span><b>SUNU STYLE</b><small>{t.tagline}</small></span></a>
      <nav className={menuOpen ? 'ss-nav open' : 'ss-nav'}>
        <button className="ss-nav-pill" onClick={() => goTo('top')}>{t.home}</button>
        <div className="ss-shop">
          <button onClick={() => setShopOpen(!shopOpen)} aria-expanded={shopOpen}>{t.shop}<ChevronDown size={16}/></button>
          <div className={shopOpen ? 'ss-shop-menu open' : 'ss-shop-menu'}>
            <button onClick={() => openCategory('all')}>{t.all}</button>
            {categories.map(c => <button key={c.id} onClick={() => openCategory(c.id)}>{catName(c)}</button>)}
          </div>
        </div>
        <button onClick={() => goTo('a-propos')}>{t.about}</button>
        <button onClick={() => goTo('contact')}>{t.contact}</button>
        <div className="ss-mobile-extra">
          <button className="ss-mobile-account" onClick={openAccount}>{accountLabel}</button>
          {user && userRole && <button className="ss-mobile-link" onClick={() => { setMenuOpen(false); setAuthOpen(true) }}>Compte</button>}
          <div className="ss-mobile-lang"><button className={lang === 'fr' ? 'chosen' : ''} onClick={() => setLang('fr')}>Français</button><button className={lang === 'wo' ? 'chosen' : ''} onClick={() => setLang('wo')}>Wolof</button></div>
        </div>
      </nav>
      <div className="ss-actions">
        <span className="ss-lang"><button className={lang === 'fr' ? 'chosen' : ''} onClick={() => setLang('fr')}>FR</button>/<button className={lang === 'wo' ? 'chosen' : ''} onClick={() => setLang('wo')}>WO</button></span>
        <button className="ss-icon" onClick={() => { goTo('collection'); setTimeout(() => document.getElementById('ss-search')?.focus(), 500) }} aria-label="Rechercher"><Search size={23} strokeWidth={1.7}/></button>
        <button className="ss-icon ss-account" onClick={openAccount} aria-label={accountLabel} title={accountLabel}><UserRound size={23} strokeWidth={1.7}/>{user && userRole && <span className="ss-account-label">{userRole === 'admin' ? 'Admin' : 'Mon espace'}</span>}</button>
        <button className="ss-icon" onClick={() => goTo('collection')} aria-label="Boutique"><ShoppingBag size={23} strokeWidth={1.7}/></button>
      </div>
    </header>
    <main id="top">
      <section className="ss-hero">
        <div className="ss-hero-copy">
          <span className="ss-script">{t.heroScript}</span>
          <h1>SUNU STYLE</h1>
          <span className="ss-gold-line" aria-hidden="true"></span>
          <p>{t.heroText}</p>
          <a className="ss-btn" href="#collection" onClick={e => { e.preventDefault(); goTo('collection') }}>{t.explore}<ArrowRight size={18}/></a>
        </div>
        <div className="ss-hero-photo"><img src="/hero-hijab.jpg" alt="Femme portant un hijab noir, collection SUNU STYLE"/></div>
      </section>
      <section className="ss-features">
        <div><Truck size={30} strokeWidth={1.4}/><span>{t.feature1}</span></div>
        <div><MessageCircle size={30} strokeWidth={1.4}/><span>{t.feature2}</span></div>
        <div><Sparkles size={30} strokeWidth={1.4}/><span>{t.feature3}</span></div>
        <div><Heart size={30} strokeWidth={1.4}/><span>{t.feature4}</span></div>
      </section>
      <section className="ss-categories">
        <div className="ss-kicker"><span/>{t.catKicker}<span/></div>
        <h2>{t.catTitle} <Heart size={30} strokeWidth={1.6}/></h2>
        <div className="ss-cat-grid">{categories.map((c, i) => { const img = firstImage(c.id); return <button key={c.id} className="ss-cat-card" onClick={() => openCategory(c.id)} style={{ background: fabricTones[i % 4] }}>
          {img ? <img src={publicImageUrl(img.storage_path)} alt={img.alt_text ?? catName(c)} loading="lazy"/> : <HijabSilhouette/>}
          <span className="ss-cat-label">{catName(c)}<span className="ss-round"><ArrowRight size={16}/></span></span>
        </button> })}</div>
      </section>
      <section className="ss-banner">
        <div className="ss-banner-copy">
          <span className="ss-script big">{t.collectionsScript} <Heart size={30} strokeWidth={1.4}/></span>
          <p>{t.collectionsText}</p>
          <a className="ss-btn" href="#collection" onClick={e => { e.preventDefault(); openCategory('all') }}>{t.discover}<ArrowRight size={18}/></a>
        </div>
        <div className="ss-banner-strip">{[0, 1, 2, 3].map(i => { const p = showcase[i]; return <div key={i} className="ss-slice" style={{ background: fabricTones[i] }}>
          {p?.images?.[0] ? <img src={publicImageUrl(p.images[0].storage_path)} alt={p.images[0].alt_text ?? p.name_fr} loading="lazy"/> : <HijabSilhouette/>}
        </div> })}</div>
      </section>
      <section className="collection ss-collection" id="collection">
        <div className="ss-kicker"><span/>{t.featured}<span/></div>
        <h2 className="ss-section-title">{t.subtitle}</h2>
        <div className="filter-row"><div className="search-box"><Search size={17}/><input id="ss-search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search}/></div><div className="filters"><select value={category} onChange={e => setCategory(e.target.value)}><option value="all">{t.filters} · {t.all}</option>{categories.map(c => <option value={c.id} key={c.id}>{catName(c)}</option>)}</select><label className="price-filter"><span>{t.price} : {maxPrice} $</span><input type="range" min="5" max="300" step="5" value={maxPrice} onChange={e => setMaxPrice(Number(e.target.value))}/></label></div></div>
        <div className="product-grid" id="products">{visible.length ? visible.map(p => <article className="product-card" key={p.id}><a className="product-photo" href="#produit" onClick={e => { e.preventDefault(); setSelected(p) }} aria-label={`Voir ${p.name_fr} en grand`}>{p.images?.[0] ? <img src={publicImageUrl(p.images[0].storage_path)} alt={p.images[0].alt_text ?? p.name_fr} loading="lazy"/> : <span className="photo-placeholder"><ShoppingBag size={28}/></span>}<span className="product-tag">{categories.find(c => c.id === p.category_id)?.name_fr}</span><span className="quick-order" aria-hidden="true"><Search size={17}/></span></a><div className="product-info"><span className="seller-name">{p.seller?.display_name ?? 'SUNU STYLE'}</span><h3><button className="product-title-button" onClick={() => setSelected(p)}>{lang === 'wo' && p.name_wo ? p.name_wo : p.name_fr}</button></h3><div className="product-bottom"><b>{p.price_xof.toLocaleString('fr-CA')} <small>$</small></b>{orderLink(p) ? <a href={orderLink(p)} target="_blank" rel="noreferrer" className="order-link">{t.whatsapp}<ArrowRight size={14}/></a> : <span className="order-link disabled">{t.noPhone}</span>}</div>{lang === 'wo' && p.translation_status !== 'verified' && <small className="translation-note">{t.translationNote}</small>}</div></article>) : <div className="empty-state"><ShoppingBag size={28}/><p>{t.empty}</p></div>}</div>
      </section>
      <section className="ss-about" id="a-propos">
        <span className="ss-script">{t.aboutScript}</span>
        <h2>{t.aboutTitle}<br/><em>{t.aboutAccent}</em></h2>
        <p>{t.aboutText}</p>
      </section>
      <section className="ss-community" id="contact">
        <div className="ss-community-text"><Instagram size={34} strokeWidth={1.4}/><div><b>{t.communityTitle}</b><small>{t.communityText}</small></div></div>
        <a className="ss-btn dark" href="https://www.instagram.com/sunustyle_officiel/" target="_blank" rel="noreferrer">{t.follow}<ArrowRight size={18}/></a>
      </section>
    </main>
    <footer className="ss-footer">
      <a className="ss-brand" href="#top" onClick={e => { e.preventDefault(); goTo('top') }}><HijabMark/><span><b>SUNU STYLE</b><small>{t.tagline}</small></span></a>
      <nav><button onClick={() => goTo('collection')}>{t.shop}</button><span>|</span><button onClick={() => goTo('a-propos')}>{t.about}</button><span>|</span><button onClick={() => goTo('contact')}>{t.contact}</button><span>|</span><a href="#privacy">Confidentialité</a></nav>
      <p className="ss-script">{t.footerScript} <Heart size={22} strokeWidth={1.4}/></p>
      <small className="ss-copyright">© 2026 SUNU STYLE · {t.footer}</small>
    </footer>
    {selected && <ProductModal product={selected} categoryName={categories.find(c => c.id === selected.category_id)?.name_fr} orderLink={orderLink(selected)} lang={lang} whatsappLabel={t.whatsapp} noPhoneLabel={t.noPhone} onClose={() => setSelected(null)} />}
    {user && !userRole && roleError && <div className="setup-notice">{roleError}</div>}
    {!isSupabaseConfigured && <div className="setup-notice">Configuration Supabase requise pour charger les produits et activer les espaces sécurisés.</div>}
    {workspaceOpen && user && (userRole === 'admin' ? <AdminDashboard user={user} onClose={() => setWorkspaceOpen(false)} /> : <SellerDashboard user={user} onClose={() => setWorkspaceOpen(false)} />)}
    {authOpen && <AuthDialog user={user} role={userRole} onClose={() => setAuthOpen(false)} onSignedOut={() => { void supabase?.auth.signOut(); setUser(null); setUserRole(null) }} />}
  </div>
}

function AuthDialog({ user, role, onClose, onSignedOut }: { user: User | null; role: 'seller' | 'admin' | null; onClose: () => void; onSignedOut: () => void }) {
  const [email, setEmail] = useState('')
  const [signInPassword, setSignInPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetMode, setResetMode] = useState(false)

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) { setMessage('La connexion Supabase doit être configurée avant de se connecter.'); return }
    setBusy(true); setMessage('')
    const { error } = await supabase.auth.signInWithPassword({ email, password: signInPassword })
    setBusy(false)
    if (error) setMessage('Connexion impossible. Vérifie ton adresse courriel et ton mot de passe.')
    else setMessage('Connexion réussie. Ouvre « Mon espace » en haut de la page pour gérer tes produits.')
  }

  async function saveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    if (newPassword.length < 12) { setMessage('Choisis un mot de passe d’au moins 12 caractères.'); return }
    if (newPassword !== confirmPassword) { setMessage('Les deux mots de passe ne sont pas identiques.'); return }
    setBusy(true); setMessage('')
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setBusy(false)
    if (error) setMessage('Le mot de passe n’a pas pu être enregistré. Réessaie.')
    else { setNewPassword(''); setConfirmPassword(''); setMessage('Mot de passe enregistré. Tu peux désormais te connecter avec ton adresse courriel.'); }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) { setMessage('La connexion Supabase doit être configurée avant de continuer.'); return }
    setBusy(true); setMessage('')
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
    setBusy(false)
    if (error) setMessage('Le courriel n’a pas pu être envoyé. Vérifie l’adresse et réessaie.')
    else setMessage('Un courriel vient d’être envoyé. Garde ce site ouvert, puis ouvre le lien reçu.')
  }

  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="modal-close" onClick={onClose} aria-label="Fermer"><X size={19}/></button><div className="eyebrow"><span/> SUNU STYLE · ÉQUIPE</div><h2 id="auth-title">{user ? 'Bienvenue' : resetMode ? 'Créer un mot de passe' : 'Connexion'}</h2>{user ? <><p>Connectée avec {user.email}. Rôle : <b>{role ?? 'en cours de chargement'}</b>.</p><form onSubmit={saveNewPassword} className="password-form"><p className="auth-hint">Choisis ton mot de passe personnel pour ce compte.</p><label>Nouveau mot de passe<input type="password" autoComplete="new-password" minLength={12} required value={newPassword} onChange={e => setNewPassword(e.target.value)}/></label><label>Confirmer le mot de passe<input type="password" autoComplete="new-password" minLength={12} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}/></label><button className="button secondary auth-submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer le mot de passe'}<ArrowRight size={16}/></button></form><p className="auth-hint">Tes produits se gèrent depuis « Mon espace » en haut de la page.</p><button className="button primary auth-submit" onClick={onSignedOut}>Se déconnecter</button></> : resetMode ? <><p className="auth-hint">Entre l’adresse utilisée pour l’invitation. Nous t’enverrons un lien pour choisir ton mot de passe.</p><form onSubmit={requestPasswordReset}><label>Adresse courriel<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/></label><button className="button primary auth-submit" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer le lien'}<ArrowRight size={16}/></button></form><button className="form-link" onClick={() => { setResetMode(false); setMessage('') }}>Retour à la connexion</button></> : <><p className="auth-hint">Accès réservé aux comptes créés pour l’équipe SUNU STYLE.</p><form onSubmit={signIn}><label>Adresse courriel<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/></label><label>Mot de passe<input type="password" autoComplete="current-password" required value={signInPassword} onChange={e => setSignInPassword(e.target.value)}/></label><button className="button primary auth-submit" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}<ArrowRight size={16}/></button></form><button className="form-link" onClick={() => { setResetMode(true); setMessage('') }}>Créer ou réinitialiser mon mot de passe</button></>}{message && <p className="auth-message" role="status">{message}</p>}</section></div>
}

/* Logo : silhouette de femme en hijab avec une couronne (dessin original) */
function HijabMark() {
  return <svg className="ss-mark" viewBox="0 0 64 72" width="54" height="60" aria-hidden="true">
    <path d="M20 14 24 5l6 6 4-8 4 8 6-6 4 9z" fill="#c99a5b"/>
    <path d="M32 16c-12 0-20 9-20 21 0 8 3 14 3 20-4 5-9 8-13 12h60c-6-4-11-9-13-15 4-4 6-9 5-15-1-12-10-23-22-23z" fill="#5b0f22"/>
    <path d="M40 30c3 2 5 6 5 10s-2 7-5 8l2 4c-3 1-6 0-8-1 2-4 3-9 3-13 0-3 1-6 3-8z" fill="#f8ece8"/>
  </svg>
}

/* Image de remplacement tant qu'il n'y a pas de vraie photo */
function HijabSilhouette() {
  return <svg className="ss-silhouette" viewBox="0 0 100 120" aria-hidden="true">
    <path d="M50 14c-18 0-30 14-30 32 0 12 4 22 5 30-7 9-15 16-22 30h94c-9-12-17-20-21-28 6-7 9-15 8-25-2-20-16-39-34-39z" fill="currentColor"/>
  </svg>
}
