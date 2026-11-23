import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Search, ShoppingBag, ShoppingCart, Heart, MapPin, UserRound, Menu, X, Leaf, Instagram, Facebook } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import SellerDashboard from './SellerDashboard'
import AdminDashboard from './AdminDashboard'
import ProductModal from './ProductModal'
import { publicImageUrl } from './lib/images'
import { copy, type Language } from './i18n'
import type { Category, Product } from './types'

const fallbackCategories: Category[] = [
  { id: 'women', name_fr: 'Femmes', name_wo: 'Jigéen', slug: 'femmes' }, { id: 'men', name_fr: 'Hommes', name_wo: 'Góor', slug: 'hommes' },
  { id: 'shoes', name_fr: 'Chaussures', name_wo: 'Dallu', slug: 'chaussures' }, { id: 'hijabs', name_fr: 'Hijabs', name_wo: 'Hijab', slug: 'hijabs' }, { id: 'accessories', name_fr: 'Accessoires', name_wo: 'Yëf yu yokk', slug: 'accessoires' }
]

export default function App() {
  const [lang, setLang] = useState<Language>('fr')
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>(fallbackCategories)
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [maxPrice, setMaxPrice] = useState(300000)
  const [menuOpen, setMenuOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(() => window.location.hash.includes('type=invite') || window.location.hash.includes('type=recovery'))
  const [user, setUser] = useState<User | null>(null)
  const [userRole, setUserRole] = useState<'seller' | 'admin' | null>(null)
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [roleError, setRoleError] = useState('')
  const [selected, setSelected] = useState<Product | null>(null)
  const t = copy[lang]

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

  return <div className="site-shell">
    <div className="topline"><Leaf size={15}/><span>{t.announcement}</span><span className="topline-right"><MapPin size={15}/>Dakar - Sénégal</span></div>
    <header className="header">
      <button className="icon-button mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">{menuOpen ? <X/> : <Menu/>}</button>
      <a className="brand brand-africa" href="#top"><AfricaMark/><span>SUNU STYLE</span></a>
      <nav className={menuOpen ? 'nav open' : 'nav'}>{categories.map(c => <button key={c.id} onClick={() => { setCategory(c.id); setMenuOpen(false); document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }) }}>{lang === 'fr' ? c.name_fr : c.name_wo}</button>)}<div className="mobile-account">{user && userRole ? <><button className="mobile-account-main" onClick={() => { setMenuOpen(false); setWorkspaceOpen(true) }}>{userRole === 'admin' ? 'Administration' : 'Mon espace'}</button><button className="mobile-account-link" onClick={() => { setMenuOpen(false); setAuthOpen(true) }}>Compte</button></> : <button className="mobile-account-main" onClick={() => { setMenuOpen(false); setAuthOpen(true) }}>Connexion</button>}<div className="mobile-language"><button className={lang === 'fr' ? 'chosen' : ''} onClick={() => setLang('fr')}>Français</button><button className={lang === 'wo' ? 'chosen' : ''} onClick={() => setLang('wo')}>Wolof</button></div></div></nav>
      <div className="header-actions">{user && userRole ? <><button className="team-link" onClick={() => setWorkspaceOpen(true)}>{userRole === 'admin' ? 'Administration' : 'Mon espace'}</button><button className="team-link account-link" onClick={() => setAuthOpen(true)}>Compte</button></> : <button className="team-link" onClick={() => setAuthOpen(true)}>Connexion</button>}<label className="language"><span className={lang === 'fr' ? 'chosen' : ''} onClick={() => setLang('fr')}>FR</span><i>/</i><span className={lang === 'wo' ? 'chosen' : ''} onClick={() => setLang('wo')}>WO</span></label><button className="icon-button account-icon" onClick={() => user && userRole ? setWorkspaceOpen(true) : setAuthOpen(true)} aria-label={user && userRole ? (userRole === 'admin' ? 'Administration' : 'Mon espace') : 'Connexion'}><UserRound size={24} strokeWidth={1.7}/></button><button className="icon-button wish" aria-label="Favoris"><Heart size={24} strokeWidth={1.7}/></button><button className="icon-button bag" aria-label="Panier"><ShoppingCart size={24} strokeWidth={1.7}/></button></div>
    </header>
    <main id="top">
      <section className="hero hero-family">
        <img className="family-photo" src="/hero-family.jpg" alt="Quatre membres de la famille SUNU STYLE, chacun dans son propre style" />
        <div className="family-grid">{['Vendeuse au foulard vert', 'Vendeuse en hijab blanc', 'Vendeuse au foulard orange', 'Vendeur en veste noire'].map((label, i) => <img key={label} src={`/family-${i + 1}.jpg`} alt={label} />)}</div>
        <div className="family-shade" aria-hidden="true"></div>
        <div className="family-copy">
          <h1>{t.heroTitle}{t.heroAccent && <em>{t.heroAccent}</em>}</h1>
          <svg className="family-swoosh" viewBox="0 0 240 16" aria-hidden="true"><path d="M4 12C70 3 160 1 236 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/></svg>
          <p>{t.heroText}</p>
          <a className="family-cta" href="#collection">{t.explore}<ArrowRight size={20}/></a>
        </div>
        <small className="family-credit">Photos : la famille SUNU STYLE · KX Vision</small>
      </section>
      <section className="category-strip collection-strip"><span className="strip-label">Explorer par collection</span>{categories.map((c, i) => <button key={c.id} onClick={() => { setCategory(c.id); document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }) }}>{i > 0 && <span className="strip-num">0{i+1}</span>}<b>{lang === 'fr' ? c.name_fr : c.name_wo}</b>{i < categories.length - 1 && <ArrowRight size={17}/>}</button>)}</section>
      <section className="collection" id="collection">
        <div className="section-heading"><div><div className="eyebrow"><span/> {t.featured}</div><h2>À découvrir <em>maintenant</em></h2><p>{t.subtitle}</p></div><a href="#products" className="text-link">{t.all}<ArrowRight size={16}/></a></div>
        <div className="filter-row"><div className="search-box"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search}/></div><div className="filters"><select value={category} onChange={e => setCategory(e.target.value)}><option value="all">{t.filters} · {t.all}</option>{categories.map(c => <option value={c.id} key={c.id}>{lang === 'fr' ? c.name_fr : c.name_wo}</option>)}</select><label className="price-filter"><span>{t.price}: {maxPrice.toLocaleString('fr-FR')} FCFA</span><input type="range" min="5000" max="300000" step="5000" value={maxPrice} onChange={e => setMaxPrice(Number(e.target.value))}/></label></div></div>
        <div className="product-grid" id="products">{visible.length ? visible.map(p => <article className="product-card" key={p.id}><a className="product-photo" href="#produit" onClick={e => { e.preventDefault(); setSelected(p) }} aria-label={`Voir ${p.name_fr} en grand`}>{p.images?.[0] ? <img src={publicImageUrl(p.images[0].storage_path)} alt={p.images[0].alt_text ?? p.name_fr} loading="lazy"/> : <span className="photo-placeholder"><ShoppingBag size={28}/></span>}<span className="product-tag">{categories.find(c => c.id === p.category_id)?.name_fr}</span><span className="quick-order" aria-hidden="true"><Search size={17}/></span></a><div className="product-info"><span className="seller-name">{p.seller?.display_name ?? 'Boutique partenaire'}</span><h3><button className="product-title-button" onClick={() => setSelected(p)}>{lang === 'wo' && p.name_wo ? p.name_wo : p.name_fr}</button></h3><div className="product-bottom"><b>{p.price_xof.toLocaleString('fr-FR')} <small>FCFA</small></b>{orderLink(p) ? <a href={orderLink(p)} target="_blank" rel="noreferrer" className="order-link">{t.whatsapp}<ArrowRight size={14}/></a> : <span className="order-link disabled">{t.noPhone}</span>}</div>{lang === 'wo' && p.translation_status !== 'verified' && <small className="translation-note">{t.translationNote}</small>}</div></article>) : <div className="empty-state"><ShoppingBag size={28}/><p>{t.empty}</p></div>}</div>
        <div className="ad-slot"><span>ESPACE PARTENAIRE</span><b>Un bel espace pour les marques qui nous ressemblent.</b><small>Emplacement publicitaire discret</small></div>
      </section>
      <section className="values"><div className="value-mark">S.</div><div><span className="eyebrow">SUNU STYLE · DE CHEZ NOUS</span><h2>Le style a meilleur goût<br/><em>quand il nous ressemble.</em></h2></div><p>Une sélection indépendante, portée par cinq boutiques familiales au Sénégal. Chaque pièce raconte une histoire, chaque achat soutient un commerce de proximité.</p></section>
    </main>
    <footer className="footer"><a className="brand inverse" href="#top"><span className="brand-mark">S</span><span>SUNU <b>STYLE</b><small>La mode d'ici</small></span></a><p>{t.footer}</p><div className="social"><a href="#instagram" aria-label="Instagram"><Instagram/></a><a href="#facebook" aria-label="Facebook"><Facebook/></a></div><div className="footer-bottom"><span>© 2026 SUNU STYLE</span><span>FAIT AVEC ♥ AU SÉNÉGAL</span><a href="#privacy">Confidentialité</a></div></footer>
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

function AfricaMark() {
  return <svg className="africa-mark" viewBox="0 0 40 44" width="38" height="42" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M12.5 2.5 18 2l3.2 2.6 4.6-.4 1.8 2.8 3.4 4.4 4.6.6-1.2 3.6-4.2 5-1 5.6-3.4 5.4-4.2 6.6-2.6 2-1.6-3.6.6-5.4-2.6-6.6.4-4.6-2-2.4-5.2-.8-4.2-4.6-.2-4.8 2.6-4.8z"/>
    <path d="M35.6 30.5 34 35.8"/>
  </svg>
}
