import { useEffect, useState } from 'react'
import { loadOwnProjects } from '../services/supabaseProjects.js'
import SupabaseProjectDraft from './SupabaseProjectDraft.jsx'
import { loadSupabaseSubscriptions } from '../services/supabaseSubscriptions.js'

const statuses = {
  pending: 'در انتظار', accepted: 'پذیرفته‌شده', in_progress: 'در حال انجام',
  waiting_for_customer: 'در انتظار هنرمند', delivered: 'تحویل‌شده',
  revision_requested: 'درخواست اصلاح', completed: 'تکمیل‌شده',
  rejected: 'ردشده', cancelled: 'لغوشده',
}

export default function SupabaseProjectsWorkspace({ session, workspace, section, projectId }) {
  const [projects, setProjects] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  const [balance, setBalance] = useState(null)
  useEffect(() => {
    if (workspace !== 'artist' || section !== 'dashboard') return
    let active = true
    loadSupabaseSubscriptions(session.supabaseUserId, workspace, false)
      .then((result) => { if (active) setBalance(result.activeSubscription?.credits_remaining ?? 0) })
      .catch(() => { if (active) setBalance(null) })
    return () => { active = false }
  }, [session.supabaseUserId, workspace, section, revision])
  useEffect(() => {
    let active = true
    loadOwnProjects(session.supabaseUserId, workspace)
      .then((items) => { if (active) setProjects(items) })
      .catch((err) => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [session.supabaseUserId, workspace, revision])

  const selected = projectId ? projects.find((item) => item.id === projectId) : null
  const title = section === 'dashboard' ? 'نمای کلی' : 'پروژه‌های من'
  return <section className="workspace-page">
    <header className="workspace-page-heading"><div><div className="eyebrow">{workspace === 'artist' ? 'پنل هنرمند' : 'پنل متخصص'}</div><h1>{title}</h1><p>پروژه‌های مرتبط با حساب تو در Supabase</p></div></header>
    {workspace === 'artist' && section === 'dashboard' && <div className="credit-balance"><span>اعتبار پروژهٔ باقی‌مانده</span><strong>{balance ?? '—'}</strong><a className="button button-quiet" href="#/artist/subscription">مدیریت اشتراک</a></div>}
    {workspace === 'artist' && section === 'projects' && !projectId && <SupabaseProjectDraft userId={session.supabaseUserId} onCreated={() => setRevision((n) => n + 1)} />}
    {loading ? <p role="status">در حال دریافت پروژه‌ها…</p> : error ? <div className="empty-state" role="alert"><p>{error}</p><button className="button button-quiet" onClick={() => { setLoading(true); setError(''); setRevision((n) => n + 1) }}>تلاش دوباره</button></div>
      : projectId ? selected ? <article className="settings-panel"><h2>{selected.title}</h2><p>{selected.description}</p><p>وضعیت: {statuses[selected.status] ?? selected.status}</p><p>خدمت: {selected.service_type}</p><p>سبک: {selected.genre || 'ثبت نشده'}</p><a className="button button-quiet" href={`#/${workspace}/projects`}>بازگشت به پروژه‌ها</a></article> : <p>پروژه‌ای با این شناسه در حساب پیدا نشد.</p>
        : <><h2>{section === 'dashboard' ? 'پروژه‌های حساب' : 'فهرست پروژه‌ها'}</h2>
          {projects.length ? <div className="backend-ledger">{projects.map((item) => <article className="ledger-row" key={item.id}><div className="ledger-summary"><strong>{item.title}</strong><span>{statuses[item.status] ?? item.status} · {item.service_type}</span></div><a className="button button-quiet" href={`#/${workspace}/projects/${item.id}`}>مشاهده</a></article>)}</div> : <p className="empty-inline">هنوز پروژه‌ای برای این نقش در Supabase ثبت نشده است.</p>}
        </>}
    <p className="field-help">ثبت این فرم برای پروژه عمومی است. درخواست مستقیم و پیشنهادها در مراحل بعد متصل می‌شوند.</p>
  </section>
}
