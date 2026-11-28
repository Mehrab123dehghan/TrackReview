import { useState } from 'react'
import { updateDemoProfile } from '../utils/storage.js'

export default function DemoProfileSettings({ user, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [error, setError] = useState('')

  function save(event) {
    event.preventDefault()
    const result = updateDemoProfile(user.id, { name, email })
    if (result.error) return setError(result.error)
    setEditing(false)
    setError('')
    onSaved()
  }

  return <details className="profile-settings"><summary><span>پروفایل حساب نمایشی</span><small>نام و ایمیل آزمایشی · بدون ورود واقعی</small></summary>{editing ? <form onSubmit={save} className="profile-edit-form"><label className="field"><span>نام نمایشی</span><input required minLength="2" value={name} onChange={(event) => setName(event.target.value)} /></label><label className="field"><span>ایمیل نمایشی</span><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>{error && <small className="field-error">{error}</small>}<div><button className="button button-primary">ذخیرهٔ تغییرات</button><button type="button" className="text-button" onClick={() => { setEditing(false); setName(user.name); setEmail(user.email); setError('') }}>انصراف</button></div></form> : <div className="profile-summary"><span>{user.name} · {user.email}</span><button className="text-button" type="button" onClick={() => setEditing(true)}>ویرایش</button></div>}</details>
}
