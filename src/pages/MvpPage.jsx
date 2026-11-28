import { useMemo, useState } from 'react'
import ReviewerCard from '../components/ReviewerCard.jsx'
import RequestForm from '../components/RequestForm.jsx'
import ProjectWorkspace from '../components/ProjectWorkspace.jsx'
import SubscriptionPlans from '../components/SubscriptionPlans.jsx'
import DemoProfileSettings from '../components/DemoProfileSettings.jsx'
import { categories, reviewers } from '../data/reviewers.js'
import { addProjectDeliverable, addProjectMessage, createProject, getCreditBalance, getDatabase, rateProject, requestRevision, updateProject } from '../utils/storage.js'

const specialties = [...new Set(reviewers.map((reviewer) => reviewer.specialty))]
const genres = [...new Set(reviewers.flatMap((reviewer) => reviewer.genres))]
const services = [...new Set(reviewers.flatMap((reviewer) => reviewer.services))]
export default function MvpPage() {
  const [database, setDatabase] = useState(getDatabase)
  const [personaId, setPersonaId] = useState(() => window.localStorage.getItem('trackreview.demo.persona.v1') || 'artist-demo')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [specialtyFilter, setSpecialtyFilter] = useState('all')
  const [genreFilter, setGenreFilter] = useState('all')
  const [serviceFilter, setServiceFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedReviewerId, setSelectedReviewerId] = useState(null)
  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState('success')
  const currentUser = database.users.find((user) => user.id === personaId) ?? database.users[0]
  const balance = getCreditBalance(database, currentUser.id)
  const customerProjects = database.projects.filter((project) => project.customerId === currentUser.id)
  const expertProjects = database.projects.filter((project) => project.expertUserId === currentUser.id)
  const visibleReviewers = useMemo(() => reviewers.filter((reviewer) =>
    (specialtyFilter === 'all' || reviewer.specialty === specialtyFilter)
    && (categoryFilter === 'all' || reviewer.categories.includes(categoryFilter))
    && (genreFilter === 'all' || reviewer.genres.includes(genreFilter))
    && (serviceFilter === 'all' || reviewer.services.includes(serviceFilter))
    && (!search || `${reviewer.name} ${reviewer.role} ${reviewer.experience} ${reviewer.genres.join(' ')}`.toLowerCase().includes(search.toLowerCase())),
  ), [categoryFilter, specialtyFilter, genreFilter, serviceFilter, search])

  function refresh() { setDatabase(getDatabase()) }
  function showResult(result, success) {
    setMessage(result?.error || result?.message || success)
    setMessageKind(result?.error ? 'error' : 'success')
    refresh()
  }
  function createRequest(request) {
    const result = createProject(request)
    const success = result.alreadyProcessed
      ? `درخواست «${request.track}» قبلاً ثبت شده بود؛ اعتبار دوباره کسر نشد.`
      : `درخواست «${request.track}» ثبت و اعتبار لازم از حساب آزمایشی کم شد.`
    showResult(result, success)
    return result
  }
  function changeStatus(projectId, status, activity) { showResult(updateProject(projectId, { status }, activity, currentUser.id), 'وضعیت پروژه تغییر کرد.') }
  function sendMessage(projectId, text) { showResult(addProjectMessage(projectId, currentUser.id, text), 'پیام این پروژه در مرورگر ذخیره شد.') }
  function deliver(projectId, text) { showResult(addProjectDeliverable(projectId, currentUser.id, text), 'فیدبک به پروژه افزوده شد.') }
  function revise(projectId, text) { showResult(requestRevision(projectId, currentUser.id, text), 'درخواست بازبینی به متخصص فرستاده شد.') }
  function rate(projectId, score) { showResult(rateProject(projectId, currentUser.id, score), 'امتیاز ثبت شد و پروژه تکمیل شد.') }
  const shownProjects = currentUser.role === 'customer' ? customerProjects : expertProjects

  return <>
    <section className="product-hero section-wrap">
      <div><div className="eyebrow"><span className="eyebrow-dot" /> TrackReview · محیط محصول</div><h1>موسیقی تو،<br /><span>شایسته‌ی نقدی فراتر از یک نظر ساده است.</span></h1><p>متخصص مناسب را پیدا کن، درخواستت را با جزئیات ثبت کن و مسیر هر ترک را از شروع بررسی تا فیدبک و بازبینی در فضای کاری همان پروژه دنبال کن.</p><div className="product-hero-actions"><a className="button button-primary" href="#reviewers">جست‌وجوی متخصص‌ها <span aria-hidden="true">↓</span></a><a className="button button-quiet" href="#plans">دیدن طرح‌های دمو</a></div><small className="demo-warning">نمونهٔ دانشگاهی · خرید، اعتبار و نقش‌ها شبیه‌سازی شده‌اند؛ اطلاعات فقط در همین مرورگر نگهداری می‌شود.</small></div>
      <div className="product-hero-note"><span className="note-index">TRACK → REVIEW → REFINE</span><div className="note-wave"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div><strong>هر ترک، یک پروژه‌ی روشن.<br />هر فیدبک، قدم بعدی تو.</strong><span>کشف متخصص، مدیریت پروژه و بازخورد ساختاریافته در یک مسیر.</span></div>
    </section>

    <section className="dashboard-section section-wrap" id="dashboard">
      <div className="section-heading"><div><div className="eyebrow">محیط کار نقش‌محور · هویت نمایشی</div><h2>{currentUser.role === 'customer' ? 'میز کار هنرمند' : 'میز کار متخصص'}</h2><p>{currentUser.role === 'customer' ? 'اعتبار، اشتراک و پروژه‌های ثبت‌شدهٔ هنرمند را دنبال کن.' : 'درخواست‌های رسیده، پروژه‌های فعال و سابقهٔ فیدبک را ببین.'}</p></div><label className="role-switch">آزمایش با نقش<select value={personaId} onChange={(event) => { setPersonaId(event.target.value); window.localStorage.setItem('trackreview.demo.persona.v1', event.target.value); setMessage('') }}>{database.users.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.role === 'customer' ? 'هنرمند' : 'متخصص'}</option>)}</select></label></div>
      {message && <div className={`success-banner ${messageKind === 'error' ? 'error-banner' : ''}`} role={messageKind === 'error' ? 'alert' : 'status'}><div><strong>{message}</strong><p>وضعیت پایگاه دادهٔ نمایشی در LocalStorage همین مرورگر به‌روز شد.</p></div><button type="button" onClick={() => setMessage('')} aria-label="بستن پیام">×</button></div>}
      {currentUser.role === 'customer' ? <div className="dashboard-stats"><article><span>اعتبار آزمایشی مانده</span><strong>{balance}</strong></article><article><span>پروژه‌های فعال</span><strong>{customerProjects.filter((project) => !['completed', 'cancelled'].includes(project.status)).length}</strong></article><article><span>فیدبک‌های تحویل‌شده</span><strong>{customerProjects.filter((project) => ['delivered', 'completed'].includes(project.status)).length}</strong></article><article><span>تکمیل‌شده</span><strong>{customerProjects.filter((project) => project.status === 'completed').length}</strong></article></div> : <div className="dashboard-stats"><article><span>درخواست‌های تازه</span><strong>{expertProjects.filter((project) => project.status === 'pending').length}</strong></article><article><span>در حال بررسی</span><strong>{expertProjects.filter((project) => ['accepted', 'in_progress', 'revision_requested'].includes(project.status)).length}</strong></article><article><span>فیدبک تحویل‌شده</span><strong>{expertProjects.filter((project) => ['delivered', 'completed'].includes(project.status)).length}</strong></article><article><span>میانگین امتیاز در این مرورگر</span><strong>{(() => { const scores = expertProjects.filter((project) => project.rating).map((project) => project.rating); return scores.length ? (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1) : '—' })()}</strong></article></div>}
      <DemoProfileSettings key={currentUser.id} user={currentUser} onSaved={() => { refresh(); setMessage('پروفایل نمایشی به‌روز شد.') }} />
      {currentUser.role === 'expert' && <div className="expert-profile-panel"><div><span className="eyebrow">پروفایل و نمونه‌کار · دادهٔ ساختگی</span><h3>{reviewers.find((item) => item.id === currentUser.reviewerId)?.name}</h3><p>{reviewers.find((item) => item.id === currentUser.reviewerId)?.experience}</p></div><div><strong>خدمت‌ها و سبک‌ها</strong><p>{reviewers.find((item) => item.id === currentUser.reviewerId)?.services.join('، ')} · {reviewers.find((item) => item.id === currentUser.reviewerId)?.genres.join('، ')}</p></div><div><strong>نمونه‌ها</strong><p>{reviewers.find((item) => item.id === currentUser.reviewerId)?.portfolio.join('، ')}</p></div><small>درآمد و پرداخت متخصص در این نسخه ثبت نمی‌شود؛ نقش‌ها ورود یا مجوز واقعی ندارند.</small></div>}
      <div className="project-list-heading"><h3>{currentUser.role === 'customer' ? 'درخواست‌ها و پروژه‌های من' : 'درخواست‌های ورودی و پروژه‌ها'}</h3><span>{currentUser.role === 'customer' ? `مانده: ${balance} اعتبار آزمایشی` : 'نمای متخصص فقط درخواست‌های پیوندخورده به همین حساب نمایشی را نشان می‌دهد.'}</span></div>
      {shownProjects.length ? <div className="workspace-list">{shownProjects.map((project) => <ProjectWorkspace key={project.id} project={project} currentUser={currentUser} users={database.users} reviewer={reviewers.find((item) => item.id === project.reviewerId)} onMessage={sendMessage} onDeliver={deliver} onRate={rate} onRevision={revise} onStatus={changeStatus} />)}</div> : <div className="empty-state"><span className="empty-icon">♫</span><h3>{currentUser.role === 'customer' ? 'هنوز پروژه‌ای ثبت نکرده‌ای' : 'هنوز درخواست ورودی نداری'}</h3><p>{currentUser.role === 'customer' ? 'ابتدا اعتبار آزمایشی فعال کن، سپس متخصص انتخاب کن و اولین پروژه را بساز.' : 'وقتی هنرمند در دمو این متخصص را انتخاب کند، درخواست در این فهرست دیده می‌شود.'}</p><a className="text-link" href={currentUser.role === 'customer' ? '#plans' : '#reviewers'}>{currentUser.role === 'customer' ? 'دیدن طرح‌های اعتبار ←' : 'دیدن پروفایل دمو ←'}</a></div>}
    </section>

    {currentUser.role === 'customer' && <SubscriptionPlans database={database} user={currentUser} balance={balance} onActivated={refresh} />}

    <section className="marketplace-section section-wrap" id="reviewers">
      <div className="section-heading"><div><div className="eyebrow">بازارگاه متخصص‌ها · دادهٔ ساختگی</div><h2>متخصصی را پیدا کن که به نیاز کارت می‌خورد.</h2><p>پروفایل، سبک‌ها، خدمت‌ها و نمونه‌های ساختگی را مقایسه کن؛ امتیاز فقط از پروژه‌های همین مرورگر به‌دست می‌آید.</p></div><div className="demo-stamp">پروفایل‌های دمو <span>✳</span></div></div>
      <div className="filter-row"><label>جست‌وجو<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام، تخصص یا سبک" /></label><label>موضوع بازخورد<select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">همهٔ موضوع‌ها</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label><label>تخصص متخصص<select value={specialtyFilter} onChange={(event) => setSpecialtyFilter(event.target.value)}><option value="all">همهٔ تخصص‌ها</option>{specialties.map((specialty) => <option key={specialty} value={specialty}>{categories.find((item) => item.id === specialty)?.label ?? specialty}</option>)}</select></label><label>سبک<select value={genreFilter} onChange={(event) => setGenreFilter(event.target.value)}><option value="all">همهٔ سبک‌ها</option>{genres.map((genre) => <option key={genre}>{genre}</option>)}</select></label><label>خدمت<select value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value)}><option value="all">همهٔ خدمت‌ها</option>{services.map((service) => <option key={service}>{service}</option>)}</select></label><span className="filter-count">{visibleReviewers.length} متخصص</span></div>
      {visibleReviewers.length ? <div className="reviewer-grid">{visibleReviewers.map((reviewer) => <ReviewerCard key={reviewer.id} reviewer={reviewer} categoryLabel={categories.find((item) => item.id === reviewer.specialty)?.label ?? 'بازخورد موسیقی'} selected={selectedReviewerId === reviewer.id} rating={database.projects.filter((project) => project.reviewerId === reviewer.id && project.rating).map((project) => project.rating)} onSelect={(id) => { setSelectedReviewerId((current) => current === id ? null : id); window.location.hash = 'request' }} />)}</div> : <div className="empty-state"><h3>متخصصی با این مشخصات پیدا نشد</h3><button className="text-button" onClick={() => { setSearch(''); setCategoryFilter('all'); setSpecialtyFilter('all'); setGenreFilter('all'); setServiceFilter('all') }}>پاک‌کردن جست‌وجو و فیلتر</button></div>}
    </section>
    {currentUser.role === 'customer' && <section className="request-area section-wrap" id="request"><div className="request-intro"><div className="step-number">01</div><div><div className="eyebrow">شروع یک پروژه</div><h2>ترک و نیازت را معرفی کن.</h2><p>هزینهٔ اعتبار پیش از ثبت نمایش داده می‌شود؛ اگر اعتبار کافی نباشد، ثبت درخواست انجام نمی‌شود.</p></div></div><RequestForm reviewer={reviewers.find((item) => item.id === selectedReviewerId) ?? null} currentUser={currentUser} balance={balance} onSaved={createRequest} /></section>}
  </>
}
