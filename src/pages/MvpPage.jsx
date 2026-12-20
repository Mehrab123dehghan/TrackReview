import { useCallback, useEffect, useMemo, useState } from 'react'
import BackendProjectCard from '../components/BackendProjectCard.jsx'
import BackendRequestForm from '../components/BackendRequestForm.jsx'
import { createDemoSubscription, listError, loadWorkspaceData, markNotificationRead } from '../services/marketplace.js'
import { authCollection, pb } from '../services/pocketbase.js'
import { formatToman, getPlanById, getPlanPriceLabel, getPlansForRole } from '../data/subscriptionPlans.js'

const headings = {
  artist: {
    dashboard: ['خلاصهٔ کار هنرمند', 'پروژه‌ها، پیام‌ها و اعتبارت از پایگاه داده خوانده می‌شوند.'],
    projects: ['پروژه‌های من', 'درخواست‌ها، فایل‌ها، پیام‌ها و فیدبک‌های ذخیره‌شده.'],
    experts: ['پیداکردن متخصص', 'پروفایل‌های واقعی پایگاه داده را ببین و پروژه بساز.'],
    subscription: ['اشتراک و اعتبار', 'پلن، اعتبار پروژه و تراکنش‌های آزمایشی حساب.'],
    settings: ['تنظیمات حساب', 'اطلاعات حساب PocketBase و پروفایل هنرمند.'],
  },
  expert: {
    dashboard: ['خلاصهٔ کار متخصص', 'درخواست‌ها، پروژه‌ها و اعلان‌های پایگاه داده.'],
    requests: ['درخواست‌های دریافتی', 'درخواست مستقیم یا پروژه‌های عمومی بازارگاه.'],
    projects: ['پروژه‌های من', 'پروژه‌های پذیرفته‌شده و تکمیل‌شده.'],
    profile: ['پروفایل حرفه‌ای', 'اطلاعاتی که هنرمندان در بازارگاه می‌بینند.'],
    subscription: ['پلن متخصص', 'پلن رایگان متخصص کامل است؛ پلن‌های پولی اختیاری و آزمایشی‌اند.'],
    earnings: ['درآمد نمایشی', 'هیچ وجه یا پرداخت واقعی ثبت نمی‌شود.'],
    settings: ['تنظیمات حساب', 'اطلاعات حساب PocketBase و پروفایل متخصص.'],
  },
}

const notificationTypes = {
  direct_request: { icon: '♫', label: 'درخواست پروژه', tone: 'request' },
  new_offer: { icon: '↗', label: 'پیشنهاد تازه', tone: 'offer' },
  offer_accepted: { icon: '✓', label: 'پیشنهاد پذیرفته شد', tone: 'success' },
  offer_rejected: { icon: '↗', label: 'وضعیت پیشنهاد', tone: 'muted' },
  new_message: { icon: '…', label: 'پیام تازه', tone: 'message' },
  project_delivered: { icon: '✓', label: 'فیدبک آماده است', tone: 'success' },
  status_changed: { icon: '↻', label: 'تغییر وضعیت', tone: 'status' },
}

function notificationTime(value) {
  return new Date(value).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' })
}

function ServiceProfile({ profile, selected, onSelect }) {
  const services = Array.isArray(profile.services) && profile.services.length ? profile.services : Object.keys(profile.service_prices ?? {})
  const specialties = profile.specialties ?? []
  const genres = Array.isArray(profile.music_genres) ? profile.music_genres : []
  const portfolio = Array.isArray(profile.portfolio_items) ? profile.portfolio_items : []
  return <article className="reviewer-card backend-reviewer-card">
    <div className="reviewer-topline"><div className="reviewer-avatar lilac">{profile.display_name.slice(0, 1)}</div><div className="reviewer-identity"><h3>{profile.display_name}</h3><span>{profile.professional_title || 'متخصص بازخورد موسیقی'}</span></div><span className={`availability ${profile.accepting_requests ? 'available' : 'busy'}`}><i />{profile.accepting_requests ? 'در حال پذیرش' : 'فعلاً مشغول'}</span></div>
    <div className="reviewer-facts"><span>{specialties.join('، ') || 'تخصص ثبت نشده'}</span><span>{profile.biography || 'توضیحی ثبت نشده است.'}</span><span>سبک‌ها: {genres.join('، ') || 'ثبت نشده'}</span><span>نمونه‌کار: {portfolio.join('، ') || 'ثبت نشده'}</span><span>پروژهٔ تکمیل‌شده: {profile.completed_projects || 0}</span><span>امتیاز ذخیره‌شده: {Number(profile.average_rating || 0) ? `${profile.average_rating} از ۵` : 'هنوز امتیازی ثبت نشده'}</span></div>
    <div className="backend-service-prices">{services.length ? services.map((name) => <span key={name}>{name}</span>) : <span>خدمت‌ها در پروفایل ثبت نشده</span>}</div>
    <button className={`button ${selected ? 'button-primary' : 'button-quiet'}`} disabled={!profile.accepting_requests} onClick={() => onSelect(profile)}>{profile.accepting_requests ? selected ? 'برای درخواست انتخاب شده' : 'ثبت درخواست مستقیم' : 'درخواست نمی‌پذیرد'}</button>
  </article>
}

function ExpertProfileEditor({ profile, user, onSaved, onNotice }) {
  const [title, setTitle] = useState(profile?.professional_title ?? '')
  const [bio, setBio] = useState(profile?.biography ?? '')
  const [genres, setGenres] = useState(Array.isArray(profile?.music_genres) ? profile.music_genres.join('، ') : '')
  const [specialties, setSpecialties] = useState((profile?.specialties ?? []).join(', '))
  const [portfolio, setPortfolio] = useState(Array.isArray(profile?.portfolio_items) ? profile.portfolio_items.join('\n') : '')
  const [services, setServices] = useState(Array.isArray(profile?.services) ? profile.services.join(', ') : Object.keys(profile?.service_prices ?? {}).join(', '))
  const [accepting, setAccepting] = useState(Boolean(profile?.accepting_requests))
  const [visibility, setVisibility] = useState(profile?.profile_visibility ?? 'private')
  const [busy, setBusy] = useState(false)

  async function save(event) {
    event.preventDefault()
    const allowedSpecialties = new Set(['Mixing', 'Mastering', 'Vocal', 'Bass', 'Kick', 'EQ', 'Stereo', 'Arrangement', 'Other'])
    const specialtyValues = specialties.split(',').map((item) => item.trim()).filter(Boolean)
    if (specialtyValues.some((item) => !allowedSpecialties.has(item))) return onNotice('تخصص‌ها باید از این مقدارها باشند: Mixing, Mastering, Vocal, Bass, Kick, EQ, Stereo, Arrangement, Other.', 'error')
    const serviceValues = [...new Set(services.split(/[،,]/).map((item) => item.trim()).filter(Boolean))]
    setBusy(true)
    const payload = { user: user.id, display_name: user.display_name, professional_title: title.trim(), biography: bio.trim(), music_genres: genres.split(/[،,]/).map((item) => item.trim()).filter(Boolean), specialties: specialtyValues, services: serviceValues, portfolio_items: portfolio.split('\n').map((item) => item.trim()).filter(Boolean), accepting_requests: accepting, profile_visibility: visibility }
    try {
      if (profile?.id) await pb.collection('expert_profiles').update(profile.id, payload)
      else await pb.collection('expert_profiles').create(payload)
      onNotice('پروفایل در پایگاه داده ذخیره شد.')
      await onSaved()
    } catch (error) { onNotice(listError(error), 'error') } finally { setBusy(false) }
  }

  return <form className="settings-panel backend-profile-form" onSubmit={save}><h2>ویرایش پروفایل متخصص</h2><p>عنوان، تخصص‌ها، خدمات و نمونه‌کارت را ویرایش کن. عمومی‌بودن پروفایل و پذیرش درخواست را جداگانه روشن می‌کنی.</p><div className="backend-form-grid"><label className="field"><span>عنوان حرفه‌ای</span><input required maxLength="120" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثلاً مهندس میکس" /></label><label className="field"><span>تخصص‌ها (با ویرگول انگلیسی جدا کن)</span><input value={specialties} onChange={(event) => setSpecialties(event.target.value)} placeholder="Mixing, Mastering" /></label><label className="field backend-field-wide"><span>معرفی</span><textarea maxLength="5000" rows="4" value={bio} onChange={(event) => setBio(event.target.value)} /></label><label className="field"><span>سبک‌های موسیقی (با ویرگول جدا کن)</span><input value={genres} onChange={(event) => setGenres(event.target.value)} placeholder="پاپ، هیپ‌هاپ" /></label><label className="field backend-field-wide"><span>خدمات قابل ارائه (با ویرگول جدا کن)</span><input value={services} onChange={(event) => setServices(event.target.value)} placeholder="میکس، مسترینگ" /></label><label className="field backend-field-wide"><span>نمونه‌کارها (هر مورد در یک خط)</span><textarea rows="3" value={portfolio} onChange={(event) => setPortfolio(event.target.value)} placeholder="نمونهٔ تعادل کیک و بیس" /></label><label className="field"><span>نمایش در بازارگاه</span><select value={visibility} onChange={(event) => setVisibility(event.target.value)}><option value="private">خصوصی</option><option value="public">عمومی</option></select></label><label className="field"><span><input type="checkbox" checked={accepting} onChange={(event) => setAccepting(event.target.checked)} /> درخواست جدید می‌پذیرم</span></label></div><button className="button button-primary" disabled={busy}>{busy ? 'در حال ذخیره…' : 'ذخیرهٔ پروفایل'}</button></form>
}

function DemoPlans({ data, userId, role, onNotice, onRefresh }) {
  const active = data.activeSubscription
  const [busy, setBusy] = useState(false)
  const plans = getPlansForRole(role)
  const activePlan = getPlanById(active?.plan_id)
  const [selected, setSelected] = useState('')
  const nextPlans = plans.filter((plan) => plan.monthlyPrice > 0 && (!activePlan || plan.rank > activePlan.rank))
  const selectedPlan = plans.find((plan) => plan.id === selected) ?? nextPlans[0] ?? null

  async function buy() {
    if (!selectedPlan || busy) return
    setBusy(true)
    const idempotencyKey = globalThis.crypto?.randomUUID?.() ?? `demo-plan-${userId}-${Date.now()}`
    try {
      const result = await createDemoSubscription(selectedPlan.id, idempotencyKey)
      if (result.error) return onNotice(listError(result.error), 'error')
      onNotice(result.alreadyProcessed ? 'این تراکنش قبلاً ثبت شده بود.' : `پرداخت آزمایشی ثبت شد؛ پلن ${selectedPlan.name} تا ۳۰ روز فعال است. هیچ وجهی دریافت نشد.`)
      await onRefresh()
    } finally { setBusy(false) }
  }
  return <section className="subscription-section backend-subscription"><div className="section-heading"><div><div className="eyebrow">{role === 'artist' ? 'پلن هنرمند' : 'پلن متخصص'} · پرداخت آزمایشی</div><h2>{role === 'artist' ? 'برای هر پروژه یک اعتبار مصرف می‌شود.' : 'پلن رایگان متخصص هم برای کار کامل است.'}</h2><p>{role === 'artist' ? 'اعتبار ماهانه در PocketBase نگهداری می‌شود؛ پیام، اصلاح و پذیرش پیشنهاد اعتبار اضافه نمی‌خواهد.' : 'پلن‌های پولی متخصص اختیاری‌اند و دریافت درخواست یا تکمیل پروژه را محدود نمی‌کنند.'}</p></div><div className="credit-balance"><span>{role === 'artist' ? 'اعتبار پروژهٔ باقی‌مانده' : 'پلن فعلی'}</span><strong>{role === 'artist' ? active?.credits_remaining ?? 0 : active?.plan_name ?? 'رایگان'}</strong>{active && <small>قیمت پلن: {getPlanPriceLabel(getPlanById(active.plan_id))} · اعتبار ماهانه: {active.monthly_project_credits ?? 0} · پایان دوره: {active.plan_id.endsWith('_free') ? 'بدون هزینه' : new Date(active.expires_at).toLocaleDateString('fa-IR')}</small>}</div></div>
    <div className={`plan-grid ${role === 'expert' ? 'expert-plan-grid' : ''}`}>{plans.map((plan) => {
      const isCurrent = active?.plan_id === plan.id
      const canUpgrade = plan.monthlyPrice > 0 && (!activePlan || plan.rank > activePlan.rank)
      const isSelected = selectedPlan?.id === plan.id
      return <article key={plan.id} className={`plan-card ${plan.featured ? 'plan-featured' : ''} ${isSelected ? 'plan-selected' : ''}`}>
        {plan.featured && <span className="plan-badge">محبوب‌ترین</span>}
        {isCurrent && <span className="plan-badge current-plan-badge">پلن فعلی</span>}
        <h3>{plan.name}</h3><strong className="plan-price">{getPlanPriceLabel(plan, { includePeriod: false })}{plan.monthlyPrice > 0 && <small> / ماه</small>}</strong>
        <p className="plan-credit">{role === 'artist' ? `${plan.credits} اعتبار پروژه در هر دوره` : plan.projects}</p>
        <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        <button type="button" className={isSelected ? 'button button-primary' : 'button button-quiet'} disabled={!canUpgrade} onClick={() => setSelected(plan.id)}>{isCurrent ? 'پلن فعلی' : canUpgrade ? isSelected ? 'انتخاب شده' : 'انتخاب برای ارتقا' : 'برای ارتقا مناسب نیست'}</button>
      </article>
    })}</div>
    <div className="simulated-checkout"><div><span className="demo-stamp">DEMO · پرداخت آزمایشی</span><h3>تأیید پلن «{selectedPlan?.name ?? active?.plan_name ?? '—'}»</h3><p>{selectedPlan ? `هزینهٔ نمایشی: ${getPlanPriceLabel(selectedPlan)}. ` : ''}پس از تأیید، دورهٔ ۳۰روزه و تراکنش دمو در پایگاه داده ثبت می‌شود. در ارتقا، اعتبار باقی‌ماندهٔ دورهٔ قبلی منتقل نمی‌شود. تمدید خودکار نداریم.</p></div><button className="button button-primary" disabled={busy || !selectedPlan} onClick={buy}>{busy ? 'در حال ثبت…' : selectedPlan ? 'تأیید پرداخت آزمایشی' : 'پلن بالاتری برای انتخاب نیست'}</button></div>
    <h3 className="backend-ledger-heading">تاریخچهٔ اشتراک و اعتبار</h3>{data.transactions.length ? <div className="backend-ledger">{data.transactions.map((item) => <p key={item.id}><span>{item.description}{item.amount_toman > 0 && <small> · مبلغ شبیه‌سازی‌شده: {formatToman(item.amount_toman)} تومان</small>}</span><strong className={item.amount < 0 ? 'credit-negative' : ''}>{role === 'artist' ? `${item.amount > 0 ? `+${item.amount}` : item.amount} اعتبار پروژه` : item.plan_id ? getPlanById(item.plan_id)?.name ?? 'تراکنش پلن متخصص' : 'تراکنش اشتراک'}</strong><small>{new Date(item.created).toLocaleDateString('fa-IR')}</small></p>)}</div> : <p className="empty-inline">هنوز تراکنش اشتراکی یا اعتباری ثبت نشده است.</p>}
  </section>
}

export default function MvpPage({ userId, workspace, section, projectId = '' }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState(null)
  const [selectedExpert, setSelectedExpert] = useState(null)
  const [search, setSearch] = useState('')
  const [specialtyFilter, setSpecialtyFilter] = useState('all')

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try { setData(await loadWorkspaceData(workspace, userId)) } catch (error) { setLoadError(listError(error)) } finally { setLoading(false) }
  }, [userId, workspace])
  const showNotice = useCallback((message, kind = 'success') => setNotice({ message, kind }), [])

  useEffect(() => { void Promise.resolve().then(refresh) }, [refresh])
  useEffect(() => {
    let unsubscribe
    pb.collection('notifications').subscribe('*', () => refresh()).then((remove) => { unsubscribe = remove }).catch(() => showNotice('اتصال زندهٔ اعلان‌ها برقرار نشد؛ داده‌ها با Refresh به‌روز می‌شوند.', 'error'))
    return () => { if (unsubscribe) unsubscribe() }
  }, [refresh, showNotice])

  const user = data?.user ?? pb.authStore.model
  const titleDescription = headings[workspace]?.[section] ?? headings[workspace].dashboard
  const projects = data?.projects ?? []
  const ownProjects = isProjectOwnerList(projects, workspace, userId)
  const activeProjects = ownProjects.filter((item) => !['completed', 'cancelled', 'rejected'].includes(item.status))
  const pendingDirect = projects.filter((item) => item.selected_expert === userId && item.status === 'pending')
  const openRequests = projects.filter((item) => item.request_type === 'open' && item.status === 'pending' && !item.selected_expert)
  const completed = ownProjects.filter((item) => item.status === 'completed')
  const canOfferPublicRequests = Boolean(data?.ownExpertProfile?.profile_visibility === 'public' && data?.ownExpertProfile?.accepting_requests)
  const unreadNotifications = (data?.notifications ?? []).filter((item) => !item.is_read).length
  const filteredExperts = useMemo(() => (data?.expertProfiles ?? []).filter((profile) =>
    (profile.profile_visibility === 'public')
    && (specialtyFilter === 'all' || (profile.specialties ?? []).includes(specialtyFilter))
    && (!search || `${profile.display_name} ${profile.professional_title} ${profile.biography} ${(profile.specialties ?? []).join(' ')} ${(profile.music_genres ?? []).join(' ')}`.toLowerCase().includes(search.toLowerCase()))
  ), [data?.expertProfiles, search, specialtyFilter])

  function createdNotice(message) { showNotice(message); refresh() }
  function scrollToProjectForm() { document.getElementById('backend-request')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  async function readNotification(item) {
    const result = await markNotificationRead(item)
    if (result?.error) return showNotice(listError(result.error), 'error')
    await refresh()
  }

  async function saveSettings(event) {
    event.preventDefault()
    try {
      const updated = await pb.collection(authCollection).update(user.id, { display_name: event.currentTarget.display_name.value.trim() })
      pb.authStore.save(pb.authStore.token, updated)
      showNotice('نام نمایشی حساب در PocketBase به‌روز شد.')
      await refresh()
    } catch (error) { showNotice(listError(error), 'error') }
  }

  if (loading && !data) return <div className="workspace-page"><section className="workspace-page-heading"><h1>در حال اتصال به پایگاه داده…</h1><p>اطلاعات از PocketBase خوانده می‌شود.</p></section></div>
  if (loadError && !data) return <div className="workspace-page"><section className="empty-state backend-error-state"><span className="empty-icon">!</span><h1>ارتباط با PocketBase برقرار نشد</h1><p>{loadError}</p><p>در پوشهٔ پروژه `pocketbase.exe serve` و در ترمینال دیگر `npm run dev` را اجرا کن. اگر نخستین بار است، seed را طبق README انجام بده.</p><button className="button button-primary" onClick={refresh}>تلاش دوباره</button></section></div>
  if (!data || !user) return <div className="workspace-page"><section className="empty-state"><h1>دادهٔ حساب پیدا نشد</h1><button className="button button-primary" onClick={refresh}>بارگذاری دوباره</button></section></div>

  return <div className="workspace-page">
    <section className="workspace-page-heading"><div><div className="eyebrow">{workspace === 'artist' ? 'فضای هنرمند' : 'فضای متخصص'} · دادهٔ زنده از PocketBase</div><h1>{titleDescription[0]}</h1><p>{titleDescription[1]}</p></div><span className="demo-stamp">حساب دمو · خرید پولی نیست</span></section>
    {section === 'dashboard' && <nav className="dashboard-next-actions" aria-label="اقدام‌های اصلی این نقش">
      {workspace === 'artist' ? <><div><strong>از اینجا شروع کن</strong><span>ترک را برای دریافت بازخورد ثبت کن یا متخصص مناسب را پیدا کن.</span></div><a className="button button-primary artist-primary-action" href="#/artist/experts"><span aria-hidden="true">＋</span> ثبت پروژه / آپلود ترک</a><a className="button button-quiet artist-find-action" href="#/artist/experts">پیدا کردن متخصص <span aria-hidden="true">↗</span></a><a className="button button-quiet" href="#/artist/projects">پیگیری پروژه‌ها</a></> : <><div><strong>قدم بعدی</strong><span>درخواست‌های تازه را بررسی کن یا پروفایلت را برای بازارگاه کامل کن.</span></div><a className="button button-primary" href="#/expert/requests">بررسی درخواست‌ها ←</a><a className="button button-quiet" href="#/expert/profile">تکمیل پروفایل</a></>}
    </nav>}
    {notice && <div className={`success-banner ${notice.kind === 'error' ? 'error-banner' : ''}`} role={notice.kind === 'error' ? 'alert' : 'status'}><div>{notice.message}</div><button type="button" aria-label="بستن پیام" onClick={() => setNotice(null)}>×</button></div>}
    {loadError && <div className="success-banner error-banner" role="alert">بخشی از داده‌ها بارگذاری نشد: {loadError}<button onClick={refresh}>تلاش دوباره</button></div>}

    {section === 'dashboard' && <>
      {workspace === 'artist' ? <div className="dashboard-stats"><article><span>اعتبار پروژه</span><strong>{data.activeSubscription?.credits_remaining ?? 0}</strong></article><article><span>پروژه‌های فعال</span><strong>{activeProjects.length}</strong></article><article><span>فیدبک تحویل‌شده</span><strong>{ownProjects.filter((item) => ['delivered', 'completed'].includes(item.status)).length}</strong></article><article><span>اعلان خوانده‌نشده</span><strong>{unreadNotifications}</strong></article></div>
        : <div className="dashboard-stats"><article><span>درخواست مستقیم تازه</span><strong>{pendingDirect.length}</strong></article><article><span>پروژهٔ عمومی قابل پیشنهاد</span><strong>{openRequests.length}</strong></article><article><span>پروژه‌های فعال من</span><strong>{activeProjects.length}</strong></article><article><span>پروژهٔ تکمیل‌شده</span><strong>{completed.length}</strong></article></div>}
      <section className="backend-notifications"><div className="project-list-heading"><h2>اعلان‌های اخیر</h2><span>{unreadNotifications} خوانده‌نشده</span></div>{data.notifications.length ? <div className="backend-notification-grid">{data.notifications.slice(0, 5).map((item) => {
        const meta = notificationTypes[item.type] ?? { icon: '♪', label: 'به‌روزرسانی', tone: 'status' }
        const projectSection = workspace === 'expert' && openRequests.some((project) => project.id === item.project) ? 'requests' : 'projects'
        return <article className={`backend-notification ${item.is_read ? 'is-read' : 'unread'}`} key={item.id}>
          <span className={`notification-icon tone-${meta.tone}`} aria-hidden="true">{meta.icon}</span>
          <div className="notification-content">
            <div className="notification-topline"><span className={`notification-kind tone-${meta.tone}`}>{meta.label}</span><time>{notificationTime(item.created)}</time></div>
            <strong>{item.title}</strong>
            {item.description && <p>{item.description}</p>}
            <div className="notification-actions">
              {item.project && <a className="text-link" href={`#/${workspace}/${projectSection}/${item.project}`} onClick={() => { if (!item.is_read) void readNotification(item) }}>مشاهدهٔ پروژه ←</a>}
              {!item.is_read && <button className="notification-read-button" onClick={() => readNotification(item)}>خواندم</button>}
            </div>
          </div>
          {!item.is_read && <span className="notification-unread-dot" aria-label="خوانده‌نشده" />}
        </article>
      })}</div> : <p className="empty-inline">اعلانی نداریم.</p>}</section>
      <div className="project-list-heading"><h2>پروژه‌های اخیر</h2><a className="text-link" href={`#/${workspace}/${workspace === 'artist' ? 'projects' : 'requests'}`}>مشاهدهٔ همه ←</a></div>{ownProjects.slice(0, 2).map((project) => <BackendProjectCard key={project.id} project={project} workspace={workspace} onRefresh={refresh} onNotice={showNotice} />)}{!ownProjects.length && <div className="empty-state"><h3>{workspace === 'artist' ? 'هنوز پروژه‌ای نداری' : 'هنوز پروژه‌ای به تو تخصیص نیافته'}</h3><p>{workspace === 'artist' ? 'برای شروع، متخصصی پیدا کن و درخواستت را همراه فایل ترک ثبت کن؛ یا پروژهٔ عمومی منتشر کن.' : 'درخواست مستقیم یا پروژهٔ عمومی را از بخش درخواست‌ها ببین. برای پیشنهاد به پروژه‌های عمومی، پروفایلت باید عمومی و آمادهٔ پذیرش باشد.'}</p>{workspace === 'artist' ? <a className="button button-primary" href="#/artist/experts">شروع درخواست پروژه ←</a> : <div className="empty-actions"><a className="button button-primary" href="#/expert/requests">دیدن درخواست‌ها ←</a><a className="button button-quiet" href="#/expert/profile">تنظیم پروفایل متخصص</a></div>}</div>}
    </>}

    {(section === 'projects' || section === 'requests') && <>
      {workspace === 'expert' && section === 'requests' && <section className="backend-project-block"><div className="project-list-heading"><h2>درخواست‌های مستقیم</h2><span>{pendingDirect.length}</span></div>{pendingDirect.filter((project) => !projectId || project.id === projectId).map((project) => <BackendProjectCard key={project.id} project={project} workspace={workspace} onRefresh={refresh} onNotice={showNotice} />)}{!pendingDirect.filter((project) => !projectId || project.id === projectId).length && <div className="empty-state compact-empty"><h3>درخواست مستقیم تازه‌ای نیست</h3><p>پروژه‌های عمومی را هم بررسی کن یا وضعیت پذیرش درخواست را در پروفایلت تنظیم کن.</p><div className="empty-actions"><a className="button button-primary" href="#/expert/profile">تنظیم پذیرش درخواست</a><a className="button button-quiet" href="#/expert/projects">پروژه‌های من</a></div></div>}</section>}
      {workspace === 'expert' && section === 'requests' && <section className="backend-project-block"><div className="project-list-heading"><h2>بازارگاه درخواست‌های عمومی</h2><span>{openRequests.length}</span></div>{openRequests.filter((project) => !projectId || project.id === projectId).map((project) => <BackendProjectCard key={project.id} project={project} workspace={workspace} canOfferPublicRequests={canOfferPublicRequests} onRefresh={refresh} onNotice={showNotice} />)}{!openRequests.filter((project) => !projectId || project.id === projectId).length && <div className="empty-state compact-empty"><h3>درخواست عمومی متناسبی نیست</h3><p>بعداً دوباره بررسی کن؛ پروفایل عمومی و روشن‌بودن پذیرش درخواست، امکان ارسال پیشنهاد را فراهم می‌کند.</p><a className="button button-quiet" href="#/expert/profile">بررسی وضعیت پروفایل ←</a></div>}</section>}
      {workspace === 'artist' && section === 'requests' ? null : <section className="backend-project-block"><div className="project-list-heading"><h2>{section === 'requests' ? 'پروژه‌های تخصیص‌یافته' : 'پروژه‌های ثبت‌شده'}</h2><span>{ownProjects.length}</span></div>{ownProjects.filter((project) => !projectId || project.id === projectId).map((project) => <BackendProjectCard key={project.id} project={project} workspace={workspace} onRefresh={refresh} onNotice={showNotice} />)}{!ownProjects.filter((project) => !projectId || project.id === projectId).length && <div className="empty-state"><h3>پروژه‌ای برای نمایش نیست</h3><p>{workspace === 'artist' ? 'از انتخاب متخصص تا بارگذاری فایل، درخواست پروژه را از این مسیر ثبت کن.' : 'پذیرش درخواست‌ها و پیشنهادها در اینجا منعکس می‌شود.'}</p>{workspace === 'artist' ? <a className="button button-primary" href="#/artist/experts">رفتن به انتخاب متخصص ←</a> : <a className="button button-primary" href="#/expert/requests">بررسی درخواست‌ها ←</a>}</div>}</section>}
    </>}

    {section === 'experts' && workspace === 'artist' && <>
      <section className="marketplace-section workspace-marketplace"><div className="section-heading"><div><div className="eyebrow">بازارگاه PocketBase</div><h2>متخصصی را پیدا کن که با نیازت هماهنگ است.</h2><p>تخصص، سبک موسیقی و نمونه‌کار را مقایسه کن؛ سپس متخصص را انتخاب کن تا فرم درخواست آماده شود.</p></div><div className="artist-marketplace-actions"><span className="demo-stamp">پروفایل دمو با برچسب روشن</span><button className="button button-primary" type="button" onClick={scrollToProjectForm}><span aria-hidden="true">＋</span> ثبت پروژه / آپلود ترک</button></div></div>
        <div className="filter-row"><label>جست‌وجو<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام، خدمت یا سبک" /></label><label>تخصص<select value={specialtyFilter} onChange={(event) => setSpecialtyFilter(event.target.value)}><option value="all">همهٔ تخصص‌ها</option>{[...new Set((data.expertProfiles ?? []).flatMap((item) => item.specialties ?? []))].map((item) => <option key={item}>{item}</option>)}</select></label><span className="filter-count">{filteredExperts.length} پروفایل</span></div>
        <div className="reviewer-grid">{filteredExperts.map((profile) => <ServiceProfile key={profile.id} profile={profile} selected={selectedExpert?.id === profile.id} onSelect={(item) => { setSelectedExpert(item); scrollToProjectForm() }} />)}</div>{!filteredExperts.length && <div className="empty-state"><h3>{data.expertProfiles?.length ? 'پروفایلی با این فیلتر نیست' : 'هنوز متخصصی در بازارگاه نیست'}</h3><p>{data.expertProfiles?.length ? 'فیلتر را پاک کن یا پروژهٔ عمومی ثبت کن تا متخصص‌ها پیشنهاد بدهند.' : 'اگر می‌خواهی منتظر ورود متخصص‌ها نمانی، پروژه را از همین‌جا ثبت و نوع درخواست عمومی را انتخاب کن.'}</p><div className="empty-actions"><button className="button button-quiet" type="button" onClick={() => { setSearch(''); setSpecialtyFilter('all') }}>پاک‌کردن فیلترها</button><button className="button button-primary" type="button" onClick={scrollToProjectForm}>رفتن به فرم پروژه ↓</button></div></div>}
      </section><section className="request-area workspace-request" id="backend-request"><BackendRequestForm experts={data.expertProfiles ?? []} balance={data.activeSubscription?.credits_remaining ?? 0} onCreated={createdNotice} /></section>
    </>}

    {section === 'subscription' && <DemoPlans data={data} userId={userId} role={workspace} onNotice={showNotice} onRefresh={refresh} />}
    {section === 'profile' && workspace === 'expert' && <ExpertProfileEditor key={data.ownExpertProfile?.updated ?? data.ownExpertProfile?.id ?? 'new'} profile={data.ownExpertProfile} user={user} onSaved={refresh} onNotice={showNotice} />}
    {section === 'earnings' && workspace === 'expert' && <div className="empty-state"><span className="empty-icon">◌</span><h2>پرداخت یا برداشت واقعی وجود ندارد</h2><p>{completed.length} پروژهٔ تکمیل‌شده در پایگاه داده ثبت شده است؛ این نسخه تسویه، کیف پول یا انتقال وجه ندارد.</p><span className="demo-stamp">درآمد مالی نمایشی هم ثبت نمی‌شود</span></div>}
    {section === 'settings' && <form className="settings-panel" onSubmit={saveSettings}><h2>حساب PocketBase</h2><p>نام نمایشی در پایگاه داده ذخیره می‌شود. گذرواژه را از سمت PocketBase مدیریت کن؛ رمز واقعی را در حساب دمو استفاده نکن.</p><label className="field"><span>نام نمایشی</span><input name="display_name" defaultValue={user.display_name} required minLength="2" maxLength="100" /></label><button className="button button-primary">ذخیرهٔ نام</button>{workspace === 'expert' && data.ownExpertProfile && <a className="text-link" href="#/expert/profile">ویرایش اطلاعات تخصصی ←</a>}</form>}
  </div>
}

function isProjectOwnerList(projects, workspace, userId) {
  return workspace === 'artist' ? projects.filter((project) => project.artist === userId) : projects.filter((project) => project.selected_expert === userId)
}
