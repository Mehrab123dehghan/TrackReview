import { useRef, useState } from 'react'
import { login, register } from '../utils/auth.js'

const roleNames = { artist: 'هنرمند', expert: 'متخصص' }

export default function AuthPage({ workspace, mode, onAuthenticated, notify }) {
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const isRegister = mode === 'register'

  async function submit(event) {
    event.preventDefault()
    if (submitting.current) return
    if (isRegister && password !== confirmation) return notify('تکرار گذرواژه با گذرواژه یکسان نیست.', 'error')
    submitting.current = true
    setBusy(true)
    try {
      const result = isRegister
        ? await register({ email, username, password, displayName, workspace })
        : await login(email, password, workspace)
      if (result.error) return notify(result.error, 'error')
      if (result.pendingConfirmation) {
        notify('برای ورود، ابتدا پیوند تأیید را در ایمیل خود باز کن.', 'info')
        window.location.hash = `#/login/${workspace}`
        return
      }
      onAuthenticated(result.session, isRegister)
    } catch (error) {
      notify(error?.message || 'ارتباط با سرور برقرار نشد؛ دوباره تلاش کن.', 'error')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return <section className="auth-page section-wrap">
    <div className="auth-card">
      <a className="text-link" href="#/">← بازگشت به انتخاب مسیر</a>
      <div className="eyebrow">حساب TrackReview · نقش {roleNames[workspace]}</div>
      <h1>{isRegister ? `ساخت حساب ${roleNames[workspace]}` : `ورود ${roleNames[workspace]}`}</h1>
      <p className="auth-description">برای ورود یا ساخت حساب از ایمیل خود استفاده کن.</p>
      <form className="auth-form" onSubmit={submit}>
        {isRegister && <label className="field"><span>نام نمایشی</span><input required minLength="2" maxLength="60" value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoComplete="name" /></label>}
        {isRegister && <label className="field"><span>نام کاربری</span><input required minLength="3" maxLength="24" pattern="(?:[A-Za-z0-9_]|-)+" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" /></label>}
        <label className="field"><span>ایمیل</span><input required type="email" dir="ltr" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label>
        <label className="field"><span>گذرواژه</span><input required minLength="8" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={isRegister ? 'new-password' : 'current-password'} /></label>
        {isRegister && <label className="field"><span>تکرار گذرواژه</span><input required minLength="8" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" /></label>}
        <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'در حال ارتباط با سرور…' : isRegister ? 'ساخت حساب و ورود' : `ورود به پنل ${roleNames[workspace]}`}</button>
      </form>
      <p className="auth-toggle">{isRegister ? 'قبلاً حساب ساخته‌ای؟' : 'حساب نداری؟'} <a href={`#/${isRegister ? 'login' : 'register'}/${workspace}`}>{isRegister ? 'ورود' : 'ثبت‌نام'}</a></p>
      {!isRegister && <p className="auth-toggle">ورود از مسیر دیگر <a href={`#/login/${workspace === 'artist' ? 'expert' : 'artist'}`}>{roleNames[workspace === 'artist' ? 'expert' : 'artist']}</a></p>}
    </div>
  </section>
}
