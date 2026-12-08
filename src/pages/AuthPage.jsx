import { useState } from 'react'
import { login, register } from '../utils/auth.js'

const roleNames = { artist: 'هنرمند', expert: 'متخصص' }

export default function AuthPage({ workspace, mode, onAuthenticated }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const isRegister = mode === 'register'

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setError('')
    setSuccess('')
    if (isRegister && password !== confirmation) return setError('تکرار گذرواژه با گذرواژه یکسان نیست.')
    setBusy(true)
    try {
      const result = isRegister
        ? await register({ username, password, displayName, workspace })
        : await login(username, password, workspace)
      if (result.error) return setError(result.error)
      if (isRegister) setSuccess('حساب در پایگاه داده PocketBase ساخته شد.')
      onAuthenticated(result.session, isRegister)
    } finally {
      setBusy(false)
    }
  }

  return <section className="auth-page section-wrap">
    <div className="auth-card">
      <a className="text-link" href="#/">← بازگشت به انتخاب مسیر</a>
      <div className="eyebrow">حساب PocketBase · نقش {roleNames[workspace]}</div>
      <h1>{isRegister ? `ساخت حساب ${roleNames[workspace]}` : `ورود ${roleNames[workspace]}`}</h1>
      <p className="auth-description">حساب و گذرواژه در PocketBase ثبت می‌شوند. برای استفاده، سرور PocketBase باید جداگانه روشن و در دسترس باشد.</p>
      <form className="auth-form" onSubmit={submit}>
        {isRegister && <label className="field"><span>نام نمایشی</span><input required minLength="2" maxLength="60" value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoComplete="name" /></label>}
        <label className="field"><span>نام کاربری</span><input required minLength="3" maxLength="24" pattern={'[A-Za-z0-9_.\\-]+'} value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" /></label>
        <label className="field"><span>گذرواژه</span><input required minLength="8" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={isRegister ? 'new-password' : 'current-password'} /></label>
        {isRegister && <label className="field"><span>تکرار گذرواژه</span><input required minLength="8" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" /></label>}
        {error && <p className="auth-message error-banner" role="alert">{error}</p>}
        {success && <p className="auth-message success-banner" role="status">{success}</p>}
        <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'در حال ارتباط با سرور…' : isRegister ? 'ساخت حساب و ورود' : `ورود به پنل ${roleNames[workspace]}`}</button>
      </form>
      <p className="auth-toggle">{isRegister ? 'قبلاً حساب ساخته‌ای؟' : 'حساب نداری؟'} <a href={`#/${isRegister ? 'login' : 'register'}/${workspace}`}>{isRegister ? 'ورود' : 'ثبت‌نام'}</a></p>
      {!isRegister && <p className="auth-toggle">ورود از مسیر دیگر: <a href={`#/login/${workspace === 'artist' ? 'expert' : 'artist'}`}>{roleNames[workspace === 'artist' ? 'expert' : 'artist']}</a></p>}
      {!isRegister && <details className="demo-credentials"><summary>حساب‌های آزمایشی (پس از اجرای seed)</summary><p>هنرمند: <code>honarmand</code> / <code>honarmand</code></p><p>متخصص: <code>motekhases</code> / <code>motekhases</code></p><small>این حساب‌ها تا اجرای seed توسعه در پایگاه داده ساخته نشده‌اند؛ رمز واقعی استفاده نکن.</small></details>}
    </div>
  </section>
}
