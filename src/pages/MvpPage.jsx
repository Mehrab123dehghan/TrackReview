import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import BackendProjectCard from '../components/BackendProjectCard.jsx'
import BackendRequestForm from '../components/BackendRequestForm.jsx'
import UiIcon from '../components/UiIcon.jsx'
import ServicePicker from '../components/ServicePicker.jsx'
import { serviceById, serviceLabel, toServiceIds } from '../data/services.js'
import { createDemoSubscription, listError, loadWorkspaceData, markNotificationRead } from '../services/marketplace.js'
import { pb } from '../services/pocketbase.js'
import { updateDisplayName } from '../utils/auth.js'
import SupabaseProjectsWorkspace from '../components/SupabaseProjectsWorkspace.jsx'
import { loadSupabaseSubscriptions } from '../services/supabaseSubscriptions.js'
import { formatToman, getPlanById, getPlanPriceLabel, getPlansForRole, getUpgradeablePlans } from '../data/subscriptionPlans.js'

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
  const serviceIds = toServiceIds(profile.services?.length ? profile.services : Object.keys(profile.service_prices ?? {}).length ? Object.keys(profile.service_prices) : profile.specialties ?? [])
  const services = serviceIds.map((id) => serviceById[id]?.label).filter(Boolean)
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
  const [serviceIds, setServiceIds] = useState(toServiceIds(profile?.services?.length ? profile.services : Object.keys(profile?.service_prices ?? {}).length ? Object.keys(profile.service_prices) : profile?.specialties ?? []))
  const [portfolio, setPortfolio] = useState(Array.isArray(profile?.portfolio_items) ? profile.portfolio_items.join('\n') : '')
  const [accepting, setAccepting] = useState(Boolean(profile?.accepting_requests))
  const [visibility, setVisibility] = useState(profile?.profile_visibility ?? 'private')
  const [busy, setBusy] = useState(false)

  async function save(event) {
    event.preventDefault()
    if (accepting && serviceIds.length === 0) return onNotice('برای پذیرش درخواست، دست‌کم یک خدمت را انتخاب کن.', 'error')
    setBusy(true)
    const payload = { user: user.id, display_name: user.display_name, professional_title: title.trim(), biography: bio.trim(), music_genres: genres.split(/[،,]/).map((item) => item.trim()).filter(Boolean), portfolio_items: portfolio.split('\n').map((item) => item.trim()).filter(Boolean), accepting_requests: accepting, profile_visibility: visibility }
    try {
      const savedServices = await pb.send('/api/trackreview/expert/services/set', { method: 'POST', body: { service_ids: serviceIds, confirm_capability: true } })
      if (profile?.id || savedServices.profile?.id) await pb.collection('expert_profiles').update(profile?.id ?? savedServices.profile.id, payload)
      else await pb.collection('expert_profiles').create(payload)
      onNotice('پروفایل در پایگاه داده ذخیره شد.')
      await onSaved()
    } catch (error) { onNotice(listError(error), 'error') } finally { setBusy(false) }
  }

  return <form className="settings-panel backend-profile-form" onSubmit={save}><h2>ویرایش پروفایل متخصص</h2><p>خدمات قابل ارائه را از فهرست استاندارد انتخاب کن. همین انتخاب در درخواست‌ها و بازارگاه استفاده می‌شود.</p><div className="backend-form-grid"><label className="field"><span>عنوان حرفه‌ای</span><input required maxLength="120" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثلاً مهندس میکس" /></label><label className="field backend-field-wide"><span>معرفی</span><textarea maxLength="5000" rows="4" value={bio} onChange={(event) => setBio(event.target.value)} /></label><label className="field"><span>سبک‌های موسیقی (اختیاری)</span><input value={genres} onChange={(event) => setGenres(event.target.value)} placeholder="پاپ، هیپ‌هاپ" /><small className="field-help">صرفاً برای معرفی در پروفایل است؛ در جست‌وجو، رتبه‌بندی یا دسترسی پروژه‌ها اثر ندارد.</small></label><div className="field backend-field-wide"><ServicePicker value={serviceIds} onChange={setServiceIds} label="خدمات قابل ارائه" hint="فقط خدماتی را انتخاب کن که توان انجامشان را داری؛ تطبیق درخواست‌ها بر اساس همین خدمات انجام می‌شود." max={9} name="expert-services" /></div><label className="field backend-field-wide"><span>نمونه‌کارها (هر مورد در یک خط)</span><textarea rows="3" value={portfolio} onChange={(event) => setPortfolio(event.target.value)} placeholder="نمونهٔ تعادل کیک و بیس" /></label><div className="field"><label htmlFor="profile-visibility">نمایش پروفایل</label><select id="profile-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}><option value="private">خصوصی</option><option value="public">عمومی</option></select><small className="field-help">خصوصی: در فهرست متخصصان پیدا نمی‌شوی. عمومی: پروفایلت برای هنرمندان قابل مشاهده است.</small></div><div className="field"><label><input type="checkbox" checked={accepting} onChange={(event) => setAccepting(event.target.checked)} /> درخواست جدید می‌پذیرم</label><small className="field-help">این گزینه مستقل از نمایش پروفایل است؛ برای دریافت درخواست مستقیم یا ارسال پیشنهاد به پروژه‌های عمومی روشنش کن.</small></div></div><button className="button button-primary" disabled={busy}>{busy ? 'در حال ذخیره…' : 'ذخیرهٔ پروفایل'}</button></form>
}

function ArtistServicePreferences({ profile, user, onSaved, onNotice }) {
  const [serviceIds, setServiceIds] = useState(toServiceIds(profile?.preferred_services ?? []))
  const [busy, setBusy] = useState(false)
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const payload = { user: user.id, preferred_services: serviceIds }
      if (profile?.id) await pb.collection('artist_profiles').update(profile.id, payload)
      else await pb.collection('artist_profiles').create(payload)
      onNotice('خدمات موردعلاقهٔ هنری ذخیره شد.')
      await onSaved()
    } catch (error) { onNotice(listError(error), 'error') } finally { setBusy(false) }
  }
  return <form className="settings-panel artist-preferences" onSubmit={save}><h2>خدمات موردنیاز هنری</h2><p>برای شروع پروژه‌ها، خدمت‌های موردعلاقه‌ات را از فهرست استاندارد انتخاب کن.</p><ServicePicker value={serviceIds} onChange={setServiceIds} label="خدمات موردعلاقه" hint="انتخاب‌ها برای پیشنهاد اولیه در فرم پروژه ذخیره می‌شوند." name="artist-preferred-services" /><button className="button button-quiet" disabled={busy}>{busy ? 'در حال ذخیره…' : 'ذخیرهٔ خدمات موردعلاقه'}</button></form>
}

export function DemoPlans({ data, role, onNotice, onRefresh, activatePlan = createDemoSubscription, source = 'PocketBase' }) {
  const active = data.activeSubscription
  const [busy, setBusy] = useState(false)
  const plans = getPlansForRole(role)
  const activePlan = getPlanById(active?.plan_id)
  const [selected, setSelected] = useState('')
  const request = useRef(null)
  const nextPlans = getUpgradeablePlans(role, activePlan?.id)
  const selectedPlan = nextPlans.find((plan) => plan.id === selected) ?? nextPlans[0] ?? null

  async function buy() {
    if (!selectedPlan || busy) return
    setBusy(true)
    if (request.current?.planId !== selectedPlan.id) request.current = { planId: selectedPlan.id, key: crypto.randomUUID() }
    try {
      const result = await activatePlan(selectedPlan.id, request.current.key)
      if (result.error) return onNotice(listError(result.error), 'error')
      request.current = null
      onNotice(result.alreadyProcessed ? 'این تراکنش قبلاً ثبت شده بود.' : `پرداخت آزمایشی ثبت شد؛ پلن ${selectedPlan.name} تا ۳۰ روز فعال است. هیچ وجهی دریافت نشد.`)
      await onRefresh()
    } finally { setBusy(false) }
  }
  return <section className="subscription-section backend-subscription"><div className="section-heading"><div><div className="eyebrow">{role === 'artist' ? 'پلن هنرمند' : 'پلن متخصص'} · پرداخت آزمایشی</div><h2>{role === 'artist' ? 'برای هر پروژه یک اعتبار مصرف می‌شود.' : 'پلن رایگان متخصص هم برای کار کامل است.'}</h2><p>{role === 'artist' ? `اعتبار ماهانه در ${source} نگهداری می‌شود؛ پیام، اصلاح و پذیرش پیشنهاد اعتبار اضافه نمی‌خواهد.` : 'پلن‌های پولی متخصص اختیاری‌اند و دریافت درخواست یا تکمیل پروژه را محدود نمی‌کنند.'}</p></div><div className="credit-balance"><span>{role === 'artist' ? 'اعتبار پروژهٔ باقی‌مانده' : 'پلن فعلی'}</span><strong>{role === 'artist' ? active?.credits_remaining ?? 0 : active?.plan_name ?? 'رایگان'}</strong>{active && <small>قیمت پلن: {getPlanPriceLabel(getPlanById(active.plan_id))} · اعتبار ماهانه: {active.monthly_project_credits ?? 0} · پایان دوره: {active.expires_at ? new Date(active.expires_at).toLocaleDateString('fa-IR') : 'ثبت نشده'}</small>}</div></div>
    <div className={`plan-grid ${role === 'expert' ? 'expert-plan-grid' : ''}`}>{plans.map((plan) => {
      const isCurrent = active?.plan_id === plan.id
      const canUpgrade = plan.monthlyPrice > 0 && (!activePlan || plan.rank > activePlan.rank)
      const isSelected = selectedPlan?.id === plan.id
      return <article key={plan.id} className={`plan-card ${plan.featured ? 'plan-featured' : ''} ${isCurrent ? 'plan-current' : ''} ${canUpgrade ? 'plan-upgradeable' : ''} ${isSelected ? 'plan-selected' : ''}`}>
        {plan.featured && <span className="plan-badge">محبوب‌ترین</span>}
        {isCurrent && <span className="plan-badge current-plan-badge">پلن فعلی</span>}
        <h3>{plan.name}</h3><strong className="plan-price">{getPlanPriceLabel(plan, { includePeriod: false })}{plan.monthlyPrice > 0 && <small> / ماه</small>}</strong>
        <p className="plan-credit">{role === 'artist' ? `${plan.credits} اعتبار پروژه در هر دوره` : plan.projects}</p>
        <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        <button type="button" className={isSelected ? 'button button-primary' : 'button button-quiet'} disabled={!canUpgrade} onClick={() => setSelected(plan.id)}>{isCurrent ? 'پلن فعلی' : canUpgrade ? isSelected ? 'انتخاب شده' : 'انتخاب برای ارتقا' : 'برای ارتقا مناسب نیست'}</button>
      </article>
    })}</div>
    <div className="simulated-checkout"><div><span className="demo-stamp">DEMO · پرداخت آزمایشی</span><h3>تأیید پلن «{selectedPlan?.name ?? active?.plan_name ?? '—'}»</h3><p>{selectedPlan ? `هزینهٔ نمایشی: ${getPlanPriceLabel(selectedPlan)}. ` : ''}پس از تأیید، دورهٔ ۳۰روزه و تراکنش دمو در پایگاه داده ثبت می‌شود. در ارتقا، اعتبار باقی‌ماندهٔ دورهٔ قبلی منتقل نمی‌شود. تمدید خودکار نداریم.</p></div><button className="button button-primary" disabled={busy || !selectedPlan} onClick={buy}>{busy ? 'در حال ثبت…' : selectedPlan ? 'تأیید پرداخت آزمایشی' : 'پلن بالاتری برای انتخاب نیست'}</button></div>
    <h3 className="backend-ledger-heading">تاریخچهٔ اشتراک و اعتبار</h3>{data.historyError ? <p role="alert">{data.historyError}</p> : data.transactions.length ? <div className="backend-ledger">{data.transactions.map((item) => <article className="ledger-row" key={item.id}><div className="ledger-summary"><strong>{item.description}</strong><span>{item.amount_toman > 0 ? `${formatToman(item.amount_toman)} تومان` : role === 'expert' && item.plan_id ? getPlanById(item.plan_id)?.name ?? 'اشتراک متخصص' : 'بدون هزینه'}</span></div><time dateTime={item.created}>{new Date(item.created).toLocaleDateString('fa-IR')}</time><span className={`ledger-credit${item.amount < 0 ? ' credit-negative' : ''}`}>{role === 'artist' ? `${item.amount > 0 ? '+' : ''}${item.amount} اعتبار پروژه` : item.plan_id ? getPlanById(item.plan_id)?.name ?? 'اشتراک متخصص' : 'اشتراک'}</span></article>)}</div> : <p className="empty-inline">هنوز تراکنش اشتراکی یا اعتباری ثبت نشده است.</p>}
  </section>
}

export default function MvpPage({ userId, supabaseUserId, workspace, section, projectId = '', notify }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selectedExpert, setSelectedExpert] = useState(null)
  const [search, setSearch] = useState('')
  const [specialtyFilter, setSpecialtyFilter] = useState('all')
  const [settingsBusy, setSettingsBusy] = useState(false)
  const [supabaseBalance, setSupabaseBalance] = useState(null)

  useEffect(() => {
    if (!supabaseUserId || workspace !== 'artist' || section !== 'dashboard') return
    let active = true
    loadSupabaseSubscriptions(supabaseUserId, workspace, false)
      .then((result) => { if (active) setSupabaseBalance(result.activeSubscription?.credits_remaining ?? 0) })
      .catch(() => { if (active) setSupabaseBalance(null) })
    return () => { active = false }
  }, [supabaseUserId, workspace, section])

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try { setData(await loadWorkspaceData(workspace, userId)) } catch (error) { setLoadError(listError(error)) } finally { setLoading(false) }
  }, [userId, workspace])
  const showNotice = notify

  useEffect(() => { void Promise.resolve().then(refresh) }, [refresh])
  useEffect(() => { if (loadError) notify(loadError, 'error') }, [loadError, notify])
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
  const expertServiceIds = toServiceIds(data?.ownExpertProfile?.services?.length ? data.ownExpertProfile.services : Object.keys(data?.ownExpertProfile?.service_prices ?? {}).length ? Object.keys(data.ownExpertProfile.service_prices) : data?.ownExpertProfile?.specialties ?? [])
  const unreadNotifications = (data?.notifications ?? []).filter((item) => !item.is_read).length
  const filteredExperts = useMemo(() => (data?.expertProfiles ?? []).filter((profile) => {
    const profileServices = toServiceIds(profile.services?.length ? profile.services : Object.keys(profile.service_prices ?? {}).length ? Object.keys(profile.service_prices) : profile.specialties ?? [])
    return profile.profile_visibility === 'public'
      && (specialtyFilter === 'all' || profileServices.includes(specialtyFilter))
      && (!search || `${profile.display_name} ${profile.professional_title} ${profile.biography} ${(profile.specialties ?? []).join(' ')} ${profileServices.map((id) => serviceById[id]?.label).join(' ')}`.toLowerCase().includes(search.toLowerCase()))
  }), [data?.expertProfiles, search, specialtyFilter])

  function createdNotice(message) { showNotice(message); refresh() }
  function scrollToProjectForm() { document.getElementById('backend-request')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  async function readNotification(item) {
    const result = await markNotificationRead(item)
    if (result?.error) return showNotice(listError(result.error), 'error')
    await refresh()
  }

  async function saveSettings(event) {
    event.preventDefault()
    if (settingsBusy) return
    setSettingsBusy(true)
    try {
      const result = await updateDisplayName(event.currentTarget.display_name.value)
      if (result.error) return showNotice(result.error, 'error')
      showNotice('نام نمایشی حساب به‌روز شد.')
      await refresh()
    } catch (error) { showNotice(listError(error), 'error') } finally { setSettingsBusy(false) }
  }

  if (loading && !data) return <div className="workspace-page"><section className="workspace-page-heading"><h1>در حال اتصال به پایگاه داده…</h1><p>اطلاعات از PocketBase خوانده می‌شود.</p></section></div>
  if (loadError && !data) return <div className="workspace-page"><section className="empty-state backend-error-state"><span className="empty-icon">!</span><h1>ارتباط با PocketBase برقرار نشد</h1><p>جزئیات خطا را در اعلان پایین صفحه ببین.</p><p>در پوشهٔ پروژه `pocketbase.exe serve` و در ترمینال دیگر `npm run dev` را اجرا کن. اگر نخستین بار است، seed را طبق README انجام بده.</p><button className="button button-primary" onClick={refresh}>تلاش دوباره</button></section></div>
  if (!data || !user) return <div className="workspace-page"><section className="empty-state"><h1>دادهٔ حساب پیدا نشد</h1><button className="button button-primary" onClick={refresh}>بارگذاری دوباره</button></section></div>

  return <div className="workspace-page">
    <section className="workspace-page-heading"><div><div className="role-page-badge"><UiIcon name={workspace === 'artist' ? 'folder' : 'chart'} /><span>{workspace === 'artist' ? 'پنل هنرمند' : 'پنل متخصص'}</span><span className="role-page-separator">·</span><span>{workspace === 'artist' ? 'ساخت و مدیریت اثر' : 'خدمات حرفه‌ای صدا'}</span></div><h1>{titleDescription[0]}</h1><p>{titleDescription[1]}</p></div><span className="demo-stamp">حساب دمو · خرید پولی نیست</span></section>
    {section === 'dashboard' && <nav className="dashboard-next-actions" aria-label="اقدام‌های اصلی این نقش">
      {workspace === 'artist' ? <><div><strong>از اینجا شروع کن</strong><span>ترک را برای دریافت بازخورد ثبت کن یا متخصص مناسب را پیدا کن.</span></div><a className="button button-primary artist-primary-action" href="#/artist/experts"><UiIcon name="folder" />ثبت پروژه / آپلود ترک</a><a className="button button-quiet artist-find-action" href="#/artist/experts"><UiIcon name="search" />پیدا کردن متخصص</a><a className="button button-quiet" href="#/artist/projects"><UiIcon name="folderOpen" />پیگیری پروژه‌ها</a></> : <><div><strong>قدم بعدی</strong><span>درخواست‌های تازه را بررسی کن یا پروفایلت را برای بازارگاه کامل کن.</span></div><a className="button button-primary" href="#/expert/requests"><UiIcon name="inbox" />بررسی درخواست‌ها</a><a className="button button-quiet" href="#/expert/profile"><UiIcon name="user" />تکمیل پروفایل</a></>}
    </nav>}
    {loadError && <div className="workspace-load-warning"><span>بارگذاری برخی داده‌ها با مشکل روبه‌رو شد.</span><button className="text-button" type="button" onClick={refresh}>تلاش دوباره</button></div>}

    {section === 'dashboard' && <>
      {workspace === 'artist' ? <div className="dashboard-stats"><article><span>اعتبار پروژه</span><strong>{supabaseUserId ? supabaseBalance ?? '—' : data.activeSubscription?.credits_remaining ?? 0}</strong></article><article><span>پروژه‌های فعال</span><strong>{activeProjects.length}</strong></article><article><span>فیدبک تحویل‌شده</span><strong>{ownProjects.filter((item) => ['delivered', 'completed'].includes(item.status)).length}</strong></article><article><span>اعلان خوانده‌نشده</span><strong>{unreadNotifications}</strong></article></div>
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
      <div className="project-list-heading"><h2>پروژه‌های اخیر</h2><a className="text-link" href={`#/${workspace}/${workspace === 'artist' ? 'projects' : 'requests'}`}>مشاهدهٔ همه ←</a></div>{ownProjects.slice(0, 2).map((project) => <BackendProjectCard key={project.id} project={project} workspace={workspace} expertServices={expertServiceIds} onRefresh={refresh} onNotice={showNotice} />)}{!ownProjects.length && <div className="empty-state"><h3>{workspace === 'artist' ? 'هنوز پروژه‌ای نداری' : 'هنوز پروژه‌ای به تو تخصیص نیافته'}</h3><p>{workspace === 'artist' ? 'برای شروع، متخصصی پیدا کن و درخواستت را همراه فایل ترک ثبت کن؛ یا پروژهٔ عمومی منتشر کن.' : 'درخواست مستقیم یا پروژهٔ عمومی را از بخش درخواست‌ها ببین. برای پیشنهاد به پروژه‌های عمومی، پروفایلت باید عمومی و آمادهٔ پذیرش باشد.'}</p>{workspace === 'artist' ? <a className="button button-primary" href="#/artist/experts">شروع درخواست پروژه ←</a> : <div className="empty-actions"><a className="button button-primary" href="#/expert/requests">دیدن درخواست‌ها ←</a><a className="button button-quiet" href="#/expert/profile">تنظیم پروفایل متخصص</a></div>}</div>}
    </>}

    {section === 'projects' && workspace === 'artist' && supabaseUserId && !projectId &&
      <SupabaseProjectsWorkspace session={{ supabaseUserId }} workspace={workspace} section="projects" />}
    {(section === 'projects' || section === 'requests') && <>
      {workspace === 'expert' && section === 'requests' && <section className="backend-project-block"><div className="project-list-heading"><h2>درخواست‌های مستقیم</h2><span>{pendingDirect.length}</span></div>{pendingDirect.filter((project) => !projectId || project.id === projectId).map((project) => <BackendProjectCard key={project.id} project={project} workspace={workspace} expertServices={expertServiceIds} onRefresh={refresh} onNotice={showNotice} />)}{!pendingDirect.filter((project) => !projectId || project.id === projectId).length && <div className="empty-state compact-empty"><h3>درخواست مستقیم تازه‌ای نیست</h3><p>پروژه‌های عمومی را هم بررسی کن یا وضعیت پذیرش درخواست را در پروفایلت تنظیم کن.</p><div className="empty-actions"><a className="button button-primary" href="#/expert/profile">تنظیم پذیرش درخواست</a><a className="button button-quiet" href="#/expert/projects">پروژه‌های من</a></div></div>}</section>}
      {workspace === 'expert' && section === 'requests' && <section className="backend-project-block"><div className="project-list-heading"><h2>بازارگاه درخواست‌های عمومی</h2><span>{openRequests.length}</span></div>{openRequests.filter((project) => !projectId || project.id === projectId).map((project) => <BackendProjectCard key={project.id} project={project} workspace={workspace} expertServices={expertServiceIds} canOfferPublicRequests={canOfferPublicRequests} onRefresh={refresh} onNotice={showNotice} />)}{!openRequests.filter((project) => !projectId || project.id === projectId).length && <div className="empty-state compact-empty"><h3>درخواست عمومی متناسبی نیست</h3><p>بعداً دوباره بررسی کن؛ پروفایل عمومی و روشن‌بودن پذیرش درخواست، امکان ارسال پیشنهاد را فراهم می‌کند.</p><a className="button button-quiet" href="#/expert/profile">بررسی وضعیت پروفایل ←</a></div>}</section>}
      {workspace === 'artist' && section === 'requests' ? null : <section className="backend-project-block"><div className="project-list-heading"><h2>{section === 'requests' ? 'پروژه‌های تخصیص‌یافته' : 'پروژه‌های ثبت‌شده'}</h2><span>{ownProjects.length}</span></div>{ownProjects.filter((project) => !projectId || project.id === projectId).map((project) => <BackendProjectCard key={project.id} project={project} workspace={workspace} expertServices={expertServiceIds} onRefresh={refresh} onNotice={showNotice} />)}{!ownProjects.filter((project) => !projectId || project.id === projectId).length && <div className="empty-state"><h3>پروژه‌ای برای نمایش نیست</h3><p>{workspace === 'artist' ? 'از انتخاب متخصص تا بارگذاری فایل، درخواست پروژه را از این مسیر ثبت کن.' : 'پذیرش درخواست‌ها و پیشنهادها در اینجا منعکس می‌شود.'}</p>{workspace === 'artist' ? <a className="button button-primary" href="#/artist/experts">رفتن به انتخاب متخصص ←</a> : <a className="button button-primary" href="#/expert/requests">بررسی درخواست‌ها ←</a>}</div>}</section>}
    </>}

    {section === 'experts' && workspace === 'artist' && <>
      <section className="marketplace-section workspace-marketplace"><div className="section-heading"><div><div className="eyebrow">بازارگاه PocketBase</div><h2>متخصصی را پیدا کن که با نیازت هماهنگ است.</h2><p>تخصص، سبک موسیقی و نمونه‌کار را مقایسه کن؛ سپس متخصص را انتخاب کن تا فرم درخواست آماده شود.</p></div><div className="artist-marketplace-actions"><span className="demo-stamp">پروفایل دمو با برچسب روشن</span><button className="button button-primary" type="button" onClick={scrollToProjectForm}><span aria-hidden="true">＋</span> ثبت پروژه / آپلود ترک</button></div></div>
        <div className="filter-row"><label>جست‌وجو<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام، خدمت یا سبک" /></label><label>خدمت<select value={specialtyFilter} onChange={(event) => setSpecialtyFilter(event.target.value)}><option value="all">همهٔ خدمت‌ها</option>{[...new Set((data.expertProfiles ?? []).flatMap((item) => toServiceIds(item.services?.length ? item.services : Object.keys(item.service_prices ?? {}).length ? Object.keys(item.service_prices) : item.specialties ?? [])))].map((id) => <option key={id} value={id}>{serviceLabel(id)}</option>)}</select></label><span className="filter-count">{filteredExperts.length} پروفایل</span></div>
        <div className="reviewer-grid">{filteredExperts.map((profile) => <ServiceProfile key={profile.id} profile={profile} selected={selectedExpert?.id === profile.id} onSelect={(item) => { setSelectedExpert(item); scrollToProjectForm() }} />)}</div>{!filteredExperts.length && <div className="empty-state"><h3>{data.expertProfiles?.length ? 'پروفایلی با این فیلتر نیست' : 'هنوز متخصصی در بازارگاه نیست'}</h3><p>{data.expertProfiles?.length ? 'فیلتر را پاک کن یا پروژهٔ عمومی ثبت کن تا متخصص‌ها پیشنهاد بدهند.' : 'اگر می‌خواهی منتظر ورود متخصص‌ها نمانی، پروژه را از همین‌جا ثبت و نوع درخواست عمومی را انتخاب کن.'}</p><div className="empty-actions"><button className="button button-quiet" type="button" onClick={() => { setSearch(''); setSpecialtyFilter('all') }}>پاک‌کردن فیلترها</button><button className="button button-primary" type="button" onClick={scrollToProjectForm}>رفتن به فرم پروژه ↓</button></div></div>}
      </section><section className="request-area workspace-request" id="backend-request"><BackendRequestForm experts={data.expertProfiles ?? []} preferredServiceIds={toServiceIds(data.artistProfile?.preferred_services ?? [])} balance={data.activeSubscription?.credits_remaining ?? 0} onCreated={createdNotice} onNotice={showNotice} /></section>
    </>}

    {section === 'subscription' && <DemoPlans data={data} userId={userId} role={workspace} onNotice={showNotice} onRefresh={refresh} />}
    {section === 'profile' && workspace === 'expert' && <ExpertProfileEditor key={data.ownExpertProfile?.updated ?? data.ownExpertProfile?.id ?? 'new'} profile={data.ownExpertProfile} user={user} onSaved={refresh} onNotice={showNotice} />}
    {section === 'earnings' && workspace === 'expert' && <div className="empty-state"><span className="empty-icon">◌</span><h2>پرداخت یا برداشت واقعی وجود ندارد</h2><p>{completed.length} پروژهٔ تکمیل‌شده در پایگاه داده ثبت شده است؛ این نسخه تسویه، کیف پول یا انتقال وجه ندارد.</p><span className="demo-stamp">درآمد مالی نمایشی هم ثبت نمی‌شود</span></div>}
    {section === 'settings' && <><form className="settings-panel" onSubmit={saveSettings}><h2>حساب PocketBase</h2><p>نام نمایشی در پایگاه داده ذخیره می‌شود. گذرواژه را از سمت PocketBase مدیریت کن؛ رمز واقعی را در حساب دمو استفاده نکن.</p><label className="field"><span>نام نمایشی</span><input name="display_name" defaultValue={user.display_name} required minLength="2" maxLength="100" /></label><div className="settings-actions"><button className="button button-primary" disabled={settingsBusy}>{settingsBusy ? 'در حال ذخیره…' : 'ذخیرهٔ نام'}</button>{workspace === 'expert' && data.ownExpertProfile && <a className="button button-quiet" href="#/expert/profile"><UiIcon name="edit" />ویرایش اطلاعات تخصصی</a>}</div></form>{workspace === 'artist' && <ArtistServicePreferences key={data.artistProfile?.updated ?? data.artistProfile?.id ?? 'new-preferences'} profile={data.artistProfile} user={user} onSaved={refresh} onNotice={showNotice} />}</>}
  </div>
}

function isProjectOwnerList(projects, workspace, userId) {
  return workspace === 'artist' ? projects.filter((project) => project.artist === userId) : projects.filter((project) => project.selected_expert === userId)
}
