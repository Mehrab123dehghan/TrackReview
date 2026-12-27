import { useCallback, useEffect, useRef, useState } from 'react'
import BusinessCasePage from './pages/BusinessCasePage.jsx'
import MvpPage from './pages/MvpPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import PricingPage from './pages/PricingPage.jsx'
import WorkspaceLayout from './components/WorkspaceLayout.jsx'
import ToastViewport from './components/ToastViewport.jsx'
import UiIcon from './components/UiIcon.jsx'
import DisconnectedWorkspace from './components/DisconnectedWorkspace.jsx'
import SupabaseProjectsWorkspace from './components/SupabaseProjectsWorkspace.jsx'
import SupabaseSubscriptionWorkspace from './components/SupabaseSubscriptionWorkspace.jsx'
import { activateWorkspaceRole, consumeEmailConfirmation, getAuthAccounts, getAuthSession, initializeAuth, logout, onAuthChange, switchWorkspace } from './utils/auth.js'
import './App.css'

function navigateToHash(hash) {
  window.location.hash = hash
}

function readRoute() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (!parts.length) return { type: 'home' }
  if (parts[0] === 'business') return { type: 'business' }
  if (parts[0] === 'pricing') return { type: 'pricing' }
  if (['login', 'register'].includes(parts[0])) return { type: parts[0], workspace: parts[1] === 'expert' ? 'expert' : 'artist' }
  if (parts[0] === 'activate') return { type: 'activate', workspace: parts[1] === 'expert' ? 'expert' : 'artist' }
  if (['artist', 'expert'].includes(parts[0])) {
    const allowed = parts[0] === 'artist' ? ['dashboard', 'projects', 'experts', 'subscription', 'settings'] : ['dashboard', 'requests', 'projects', 'profile', 'subscription', 'earnings', 'settings']
    return { type: 'workspace', workspace: parts[0], section: allowed.includes(parts[1]) ? parts[1] : 'dashboard', projectId: parts[2] ?? '' }
  }
  return { type: 'home' }
}

function Navigation({ route, account }) {
  const publicPath = route.type !== 'workspace'
  return <header className="site-header">
    <a className="brand" href="#/" aria-label="ترک‌ریویو، خانه"><span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span><span>ترک<span className="brand-light">ریویو</span></span></a>
    <nav className="main-nav" aria-label="ناوبری اصلی">
      <a className={route.type === 'home' ? 'active' : ''} href="#/">خانه</a>
      <a className={route.type === 'pricing' ? 'active' : ''} href="#/pricing">پلن‌ها</a>
      <a className={route.type === 'business' ? 'active' : ''} href="#/business">پروندهٔ تحلیلی</a>
    </nav>
    {publicPath && (account ? <a className="header-cta" href={`#/${account.roles.includes('artist') ? 'artist' : 'expert'}/dashboard`}>حساب من ←</a> : <a className="header-cta" href="#/login/artist">ورود / ثبت‌نام ←</a>)}
  </header>
}

function StudioBackdrop({ expressive = false }) {
  return <div className={`studio-backdrop${expressive ? ' studio-backdrop-expressive' : ''}`} aria-hidden="true">
    <svg className="studio-lines" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice" focusable="false">
      <defs>
        <linearGradient id="studioCable" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#b68aff" stopOpacity=".42"/><stop offset=".52" stopColor="#8c6bb4" stopOpacity=".14"/><stop offset="1" stopColor="#6e9a9e" stopOpacity=".24"/></linearGradient>
        <linearGradient id="studioWave" x1="0" x2="1"><stop stopColor="#b68aff" stopOpacity=".06"/><stop offset=".5" stopColor="#b68aff" stopOpacity=".3"/><stop offset="1" stopColor="#83b7b3" stopOpacity=".08"/></linearGradient>
      </defs>
      <path className="studio-cable" d="M-80 145 C 155 145, 105 330, 300 330 S 440 115, 620 175 C 760 222, 665 385, 860 384 S 1055 175, 1240 214 C 1390 246, 1285 410, 1510 390" />
      <path className="studio-cable studio-cable-secondary" d="M-90 725 C 120 710, 160 575, 340 603 S 555 790, 710 727 S 872 534, 1060 573 S 1262 760, 1515 690" />
      <path className="studio-wave" d="M0 465 H220 l18 -24 22 49 24 -85 26 119 27 -92 24 33 h188 l17 -16 21 32 25 -63 24 89 27 -55 20 13 h235 l21 -29 22 58 26 -101 26 130 26 -81 18 23 h244" />
      <g className="studio-eq">
        <path d="M1110 85v46 M1132 66v82 M1154 96v28 M1176 52v102 M1198 78v58 M1220 60v91 M1242 101v23 M1264 72v67" />
        <circle cx="1110" cy="85" r="3"/><circle cx="1132" cy="66" r="3"/><circle cx="1154" cy="96" r="3"/><circle cx="1176" cy="52" r="3"/><circle cx="1198" cy="78" r="3"/><circle cx="1220" cy="60" r="3"/><circle cx="1242" cy="101" r="3"/><circle cx="1264" cy="72" r="3"/>
      </g>
      <g className="studio-speaker">
        <circle cx="1285" cy="640" r="91"/><circle cx="1285" cy="640" r="62"/><circle cx="1285" cy="640" r="19"/><circle cx="1285" cy="640" r="5"/>
      </g>
      <g className="studio-speaker studio-speaker-small">
        <circle cx="195" cy="783" r="51"/><circle cx="195" cy="783" r="31"/><circle cx="195" cy="783" r="8"/>
      </g>
      <circle className="studio-node" cx="860" cy="384" r="4"/><circle className="studio-node" cx="340" cy="603" r="4"/>
    </svg>
  </div>
}

function App() {
  const [route, setRoute] = useState(readRoute)
  const [session, setSession] = useState(getAuthSession)
  const [authReady, setAuthReady] = useState(false)
  const [toasts, setToasts] = useState([])
  const toastSequence = useRef(0)
  const recentToasts = useRef(new Map())
  const confirmationHandled = useRef(false)

  const notify = useCallback((message, kind = 'success') => {
    const text = String(message ?? '').trim()
    if (!text) return
    const validKind = ['success', 'error', 'warning', 'info'].includes(kind) ? kind : 'info'
    const key = `${validKind}:${text}`
    const now = Date.now()
    if (now - (recentToasts.current.get(key) ?? 0) < 1400) return
    recentToasts.current.set(key, now)
    for (const [noticeKey, time] of recentToasts.current) if (now - time > 12000) recentToasts.current.delete(noticeKey)
    const toast = { id: ++toastSequence.current, message: text, kind: validKind }
    setToasts((items) => [...items.filter((item) => `${item.kind}:${item.message}` !== key), toast].slice(-4))
  }, [])
  const dismissToast = useCallback((id) => setToasts((items) => items.filter((item) => item.id !== id)), [])

  useEffect(() => {
    const sync = () => { setRoute(readRoute()); setSession(getAuthSession()) }
    window.addEventListener('hashchange', sync)
    const unsubscribeAuth = onAuthChange(setSession)
    let active = true
    initializeAuth().finally(() => { if (active) setAuthReady(true) })
    return () => { active = false; window.removeEventListener('hashchange', sync); unsubscribeAuth() }
  }, [])

  const accounts = getAuthAccounts()
  const account = session ? accounts.find((item) => item.userId === session.userId) : null
  const user = account?.user

  useEffect(() => {
    if (!authReady || confirmationHandled.current || new URLSearchParams(window.location.search).get('auth_callback') !== 'signup') return
    confirmationHandled.current = true
    void consumeEmailConfirmation().then((result) => {
      if (result?.session) {
        setSession(result.session)
        notify('ایمیل تأیید شد و وارد حساب شدی.', 'success')
        navigateToHash(`#/${result.session.workspace}/dashboard`)
      } else {
        notify(result?.error ?? 'بازیابی نشست انجام نشد.', 'error')
        navigateToHash('#/login/artist')
      }
    })
  }, [authReady, notify])

  useEffect(() => {
    if (authReady && route.type === 'workspace' && !session) navigateToHash(`#/login/${route.workspace}`)
  }, [authReady, route, session])

  useEffect(() => {
    if (route.type !== 'workspace' || !session || session.workspace === route.workspace) return undefined
    let active = true
    switchWorkspace(session.userId, route.workspace).then((result) => {
      if (!active) return
      if (result.session) {
        setSession(result.session)
        notify(`پنل ${route.workspace === 'artist' ? 'هنرمند' : 'متخصص'} فعال شد.`)
      }
      else notify(result.error ?? 'تغییر نقش انجام نشد.', 'error')
    })
    return () => { active = false }
  }, [notify, route, session])

  function authenticated(nextSession, wasRegistered = false) {
    setSession(nextSession)
    notify(wasRegistered ? `حساب و پروفایل ${nextSession.workspace === 'artist' ? 'هنرمند' : 'متخصص'} ساخته شد و وارد شدی.` : `ورود ${nextSession.workspace === 'artist' ? 'هنرمند' : 'متخصص'} موفق بود.`)
    navigateToHash(`#/${nextSession.workspace}/dashboard`)
  }
  async function exitAccount() {
    const result = await logout()
    if (result.error) return notify(result.error, 'error')
    setSession(null)
    notify('از حساب خارج شدی.', 'info')
    navigateToHash('#/')
  }
  function addWorkspaceRole(workspace) {
    if (!session) return
    activateWorkspaceRole(session.userId, workspace).then((result) => {
      if (result.session) authenticated(result.session)
      else notify(result.error ?? 'نقش اضافه نشد.', 'error')
    })
  }
  function switchRole(workspace) {
    if (!session) return
    switchWorkspace(session.userId, workspace).then((result) => {
      if (result.session) authenticated(result.session)
      else if (!account?.roles.includes(workspace)) navigateToHash(`#/activate/${workspace}`)
      else notify(result.error ?? 'تغییر نقش انجام نشد.', 'error')
    })
  }

  let content
  if (route.type === 'business') content = <BusinessCasePage />
  else if (route.type === 'pricing') content = <PricingPage account={account} />
  else if (route.type === 'login' || route.type === 'register') content = <AuthPage key={`${route.type}-${route.workspace}`} workspace={route.workspace} mode={route.type} notify={notify} onAuthenticated={authenticated} />
  else if (route.type === 'activate') content = <section className="auth-page section-wrap"><div className="auth-card"><div className="eyebrow">همان حساب · نقش دیگر</div><h1>فعال‌کردن پنل {route.workspace === 'artist' ? 'هنرمند' : 'متخصص'}</h1><p className="auth-description">نقش تازه به همین حساب اضافه می‌شود. برای انتشار پروفایل متخصص در بازارگاه، اطلاعات تخصصی را تکمیل کن.</p>{session && account ? <div className="activation-actions"><button className="button button-primary" onClick={() => addWorkspaceRole(route.workspace)}>فعال‌کردن نقش و ورود</button><a className="button button-quiet" href={`#/${session.workspace}/dashboard`}><UiIcon name="arrowLeft" />بازگشت به پنل فعلی</a></div> : <a className="button button-primary" href={`#/login/${route.workspace}`}>ورود به حساب</a>}</div></section>
  else if (route.type === 'workspace') {
    if (!authReady) content = <section className="empty-state" role="status">در حال بازیابی نشست…</section>
    else if (!session) content = <AuthPage workspace={route.workspace} mode="login" notify={notify} onAuthenticated={authenticated} />
    else if (!account?.roles.includes(route.workspace)) content = <section className="auth-page section-wrap"><div className="auth-card"><div className="eyebrow">دسترسی نقش‌محور</div><h1>این نقش برای حساب فعال نیست</h1><p className="auth-description">برای ورود به این محیط، نقش دوم را به همین حساب اضافه کن. حساب تازه‌ای ساخته نمی‌شود.</p><button className="button button-primary" onClick={() => addWorkspaceRole(route.workspace)}>فعال‌کردن نقش {route.workspace === 'artist' ? 'هنرمند' : 'متخصص'}</button><a className="text-link" href={`#/${session.workspace}/dashboard`}>بازگشت به پنل مجاز ←</a></div></section>
    else {
      content = <WorkspaceLayout workspace={route.workspace} section={route.section} user={user} roles={account.roles} onLogout={exitAccount} onActivateRole={switchRole}>{route.section === 'subscription'
        ? <SupabaseSubscriptionWorkspace key={session.supabaseUserId + route.workspace} userId={session.supabaseUserId} legacyUserId={session.pocketBaseConnected ? session.userId : null} role={route.workspace} notify={notify} />
        : session.pocketBaseConnected
        ? <MvpPage userId={session.userId} supabaseUserId={session.supabaseUserId} workspace={route.workspace} section={route.section} projectId={route.projectId} notify={notify} />
        : ['dashboard', 'projects'].includes(route.section)
          ? <SupabaseProjectsWorkspace key={session.supabaseUserId + route.workspace} session={session} workspace={route.workspace} section={route.section} projectId={route.projectId} />
          : <DisconnectedWorkspace key={route.section} session={session} section={route.section} notify={notify} />}</WorkspaceLayout>
    }
  } else content = <LandingPage account={account} />

  const expressiveBackdrop = route.type === 'home' || route.type === 'login' || route.type === 'register' || route.type === 'activate'

  return <div className={`app-shell${expressiveBackdrop ? ' app-shell-expressive' : ''}`} dir="rtl"><StudioBackdrop expressive={expressiveBackdrop} /><ToastViewport toasts={toasts} onDismiss={dismissToast} /><Navigation route={route} account={account} /><main>{content}</main><footer className="site-footer"><span>ترک‌ریویو <span className="footer-muted">— بازخوردی برای قدم بعدی</span></span><span>نمونهٔ دانشگاهی • ورود از Supabase • خرید و پرداخت دمو</span></footer></div>
}

export default App
