import { useEffect, useState } from 'react'
import BusinessCasePage from './pages/BusinessCasePage.jsx'
import MvpPage from './pages/MvpPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import PricingPage from './pages/PricingPage.jsx'
import WorkspaceLayout from './components/WorkspaceLayout.jsx'
import { activateWorkspaceRole, getAuthAccounts, getAuthSession, logout, onAuthChange, switchWorkspace } from './utils/auth.js'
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

function App() {
  const [route, setRoute] = useState(readRoute)
  const [session, setSession] = useState(getAuthSession)
  const [authNotice, setAuthNotice] = useState('')

  useEffect(() => {
    const sync = () => { setRoute(readRoute()); setSession(getAuthSession()) }
    window.addEventListener('hashchange', sync)
    const unsubscribeAuth = onAuthChange(setSession)
    return () => { window.removeEventListener('hashchange', sync); unsubscribeAuth() }
  }, [])

  const accounts = getAuthAccounts()
  const account = session ? accounts.find((item) => item.userId === session.userId) : null
  const user = account?.user

  useEffect(() => {
    if (route.type === 'workspace' && !session) navigateToHash(`#/login/${route.workspace}`)
  }, [route, session])

  useEffect(() => {
    if (route.type !== 'workspace' || !session || session.workspace === route.workspace) return undefined
    let active = true
    switchWorkspace(session.userId, route.workspace).then((result) => {
      if (!active) return
      if (result.session) setSession(result.session)
      else setAuthNotice(result.error ?? 'تغییر نقش انجام نشد.')
    })
    return () => { active = false }
  }, [route, session])

  function authenticated(nextSession, wasRegistered = false) {
    setSession(nextSession)
    setAuthNotice(wasRegistered ? 'حساب PocketBase و پروفایل نقشت ساخته شد.' : '')
    navigateToHash(`#/${nextSession.workspace}/dashboard`)
  }
  function exitAccount() {
    logout()
    setSession(null)
    navigateToHash('#/')
  }
  function addWorkspaceRole(workspace) {
    if (!session) return
    activateWorkspaceRole(session.userId, workspace).then((result) => {
      if (result.session) authenticated(result.session)
      else setAuthNotice(result.error ?? 'نقش اضافه نشد.')
    })
  }
  function switchRole(workspace) {
    if (!session) return
    switchWorkspace(session.userId, workspace).then((result) => {
      if (result.session) authenticated(result.session)
      else if (!account?.roles.includes(workspace)) navigateToHash(`#/activate/${workspace}`)
      else setAuthNotice(result.error ?? 'تغییر نقش انجام نشد.')
    })
  }

  let content
  if (route.type === 'business') content = <BusinessCasePage />
  else if (route.type === 'pricing') content = <PricingPage account={account} />
  else if (route.type === 'login' || route.type === 'register') content = <AuthPage key={`${route.type}-${route.workspace}`} workspace={route.workspace} mode={route.type} onAuthenticated={authenticated} />
  else if (route.type === 'activate') content = <section className="auth-page section-wrap"><div className="auth-card"><div className="eyebrow">همان حساب · نقش دیگر</div><h1>فعال‌کردن پنل {route.workspace === 'artist' ? 'هنرمند' : 'متخصص'}</h1><p className="auth-description">نقش تازه در همان حساب PocketBase ذخیره می‌شود و حساب تکراری نمی‌سازد. پس از فعال‌سازی نقش متخصص، پروفایلت را کامل کن تا در بازارگاه عمومی شوی.</p>{session && account ? <><button className="button button-primary" onClick={() => addWorkspaceRole(route.workspace)}>فعال‌کردن نقش و ورود</button><a className="text-link" href={`#/${session.workspace}/dashboard`}>بازگشت به پنل فعلی ←</a></> : <a className="button button-primary" href={`#/login/${route.workspace}`}>ورود به حساب</a>}</div></section>
  else if (route.type === 'workspace') {
    if (!session) content = <AuthPage workspace={route.workspace} mode="login" onAuthenticated={authenticated} />
    else if (!account?.roles.includes(route.workspace)) content = <section className="auth-page section-wrap"><div className="auth-card"><div className="eyebrow">دسترسی نقش‌محور</div><h1>این نقش برای حساب فعال نیست</h1><p className="auth-description">برای ورود به این محیط، نقش دوم را به همین حساب اضافه کن. حساب تازه‌ای ساخته نمی‌شود.</p><button className="button button-primary" onClick={() => addWorkspaceRole(route.workspace)}>فعال‌کردن نقش {route.workspace === 'artist' ? 'هنرمند' : 'متخصص'}</button><a className="text-link" href={`#/${session.workspace}/dashboard`}>بازگشت به پنل مجاز ←</a></div></section>
    else {
      content = <WorkspaceLayout workspace={route.workspace} section={route.section} user={user} roles={account.roles} onLogout={exitAccount} onActivateRole={switchRole}><MvpPage userId={session.userId} workspace={route.workspace} section={route.section} projectId={route.projectId} /></WorkspaceLayout>
    }
  } else content = <LandingPage account={account} />

  return <div className="app-shell" dir="rtl"><Navigation route={route} account={account} /><main>{authNotice && <div className="auth-global-notice section-wrap" role="status">{authNotice}<button type="button" onClick={() => setAuthNotice('')} aria-label="بستن پیام">×</button></div>}{content}</main><footer className="site-footer"><span>ترک‌ریویو <span className="footer-muted">— بازخوردی برای قدم بعدی</span></span><span>نمونهٔ دانشگاهی • ورود از PocketBase • خرید و پرداخت دمو</span></footer></div>
}

export default App
