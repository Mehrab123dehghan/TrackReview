import { useState } from 'react'
import { pocketBaseConfigured } from '../services/pocketbase.js'
import { linkPocketBase, updateDisplayName } from '../utils/auth.js'

export default function DisconnectedWorkspace({ session, section, notify }) {
  const [password, setPassword] = useState('')
  const [name, setName] = useState(session.user.display_name)
  const [busy, setBusy] = useState(false)

  async function connect(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const result = await linkPocketBase(password)
      if (result.error) notify(result.error, 'error')
      else { setPassword(''); notify('اتصال امکانات PocketBase برقرار شد.') }
    } finally { setBusy(false) }
  }

  async function saveName(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const result = await updateDisplayName(name)
      if (result.error) notify(result.error, 'error')
      else notify('نام نمایشی حساب ذخیره شد.')
    } finally { setBusy(false) }
  }

  return <section className="workspace-page">
    {section === 'settings' ? <form className="settings-panel" onSubmit={saveName}>
      <h2>تنظیمات حساب</h2>
      <label className="field"><span>نام نمایشی</span><input required minLength="2" maxLength="100" value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button className="button button-primary" disabled={busy}>ذخیره نام</button>
    </form> : null}
    <div className="empty-state" role="status">
      <h2>اتصال امکانات پروژه</h2>
      <p>{pocketBaseConfigured ? 'برای استفاده از امکانات فعلی پروژه، اتصال حساب PocketBase را برقرار کن.' : 'این بخش هنوز به PocketBase نیاز دارد. نشانی PocketBase برای محیط فعلی تنظیم نشده است. حساب Supabase همچنان وارد است.'}</p>
      {pocketBaseConfigured && <form className="auth-form" onSubmit={connect}>
        {!session.pocketBaseLinked && <label className="field"><span>گذرواژه حساب PocketBase</span><input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></label>}
        {!session.pocketBaseLinked && <p>اگر حساب PocketBase نداری، با این گذرواژه حساب متناظر ساخته می‌شود.</p>}
        <button className="button button-primary" disabled={busy}>{busy ? 'در حال اتصال…' : 'اتصال امکانات پروژه'}</button>
      </form>}
    </div>
  </section>
}
