import { useEffect, useState } from 'react'
import {
  acceptOffer, changeProjectStatus, getProtectedAudioUrl, listError, uploadProjectVersion,
  sendProjectMessage, submitFeedback, submitOffer, submitReview,
} from '../services/marketplace.js'
import { pb } from '../services/pocketbase.js'
import UiIcon from './UiIcon.jsx'
import ServicePicker from './ServicePicker.jsx'
import { serviceById, serviceLabel, toServiceIds } from '../data/services.js'

const statusLabels = {
  pending: 'در انتظار متخصص', accepted: 'پذیرفته‌شده', in_progress: 'در حال بررسی',
  waiting_for_customer: 'منتظر هنرمند', delivered: 'فیدبک تحویل‌شده',
  revision_requested: 'بازبینی درخواست‌شده', completed: 'تکمیل‌شده', rejected: 'پذیرفته نشد', cancelled: 'لغوشده',
}
function AudioFile({ record }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    getProtectedAudioUrl(record).then((nextUrl) => { if (live) setUrl(nextUrl) }).catch(() => { if (live) setError('دریافت مجوز امن فایل انجام نشد.') })
    return () => { live = false }
  }, [record])
  return <div className="backend-file-row"><strong>نسخهٔ {record.version_number} · {record.file_type.toUpperCase()} · {(record.file_size / 1024 / 1024).toFixed(1)} مگابایت</strong>{url ? <div className="backend-file-controls"><audio controls preload="metadata" src={url}>مرورگر پخش فایل صوتی را پشتیبانی نمی‌کند.</audio><a className="text-link" href={`${url}&download=1`}>دانلود نسخه</a></div> : <small>{error || 'در حال آماده‌سازی پخش امن فایل…'}</small>}</div>
}

function serviceIdsForProject(project, acceptedOfferOnly = false) {
  const accepted = project.offers?.find((item) => item.status === 'accepted')?.service_types
  if (acceptedOfferOnly && accepted?.length) return toServiceIds(accepted)
  return toServiceIds(project.service_types?.length ? project.service_types : [project.service_type])
}

function scrollToProjectSection(id) {
  document.getElementById(id)?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'center',
  })
}

export default function BackendProjectCard({ project, workspace, expertServices = [], canOfferPublicRequests = false, onRefresh, onNotice }) {
  const [message, setMessage] = useState('')
  const [feedback, setFeedback] = useState({ title: '', description: '', timestamp: '', suggested_fix: '' })
  const [feedbackServices, setFeedbackServices] = useState(() => serviceIdsForProject(project, true))
  const [revision, setRevision] = useState('')
  const [offer, setOffer] = useState({ message: '', proposed_price: '' })
  const [offerServiceIds, setOfferServiceIds] = useState(() => toServiceIds(project.service_types?.length ? project.service_types : [project.service_type]))
  const [review, setReview] = useState({ rating: '', comment: '' })
  const [versionFile, setVersionFile] = useState(null)
  const [versionDescription, setVersionDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const isArtist = workspace === 'artist'
  const isOpenProject = project.request_type === 'open' && !project.selected_expert
  const requiredServices = serviceIdsForProject(project)
  const acceptedOfferServices = serviceIdsForProject(project, true)
  const feedbackServiceOptions = acceptedOfferServices.length ? acceptedOfferServices : requiredServices
  const providedServices = new Set(toServiceIds(expertServices))
  const missingServices = requiredServices.filter((serviceId) => !providedServices.has(serviceId))

  useEffect(() => {
    let unsubscribe
    const unread = (project.messages ?? []).filter((item) => item.sender !== pb.authStore.model?.id && !item.read_at)
    for (const item of unread) pb.collection('messages').update(item.id, { read_at: new Date().toISOString() }).catch(() => {})
    pb.collection('messages').subscribe('*', (event) => {
      if (event.record.project === project.id) onRefresh()
    }).then((remove) => { unsubscribe = remove }).catch(() => onNotice('اتصال زندهٔ پیام قطع شد؛ برای دیدن پیام تازه صفحه را تازه کن.', 'error'))
    return () => { if (unsubscribe) unsubscribe() }
  }, [onNotice, onRefresh, project.id, project.messages])

  async function run(action, success) {
    if (busy) return
    setBusy(true)
    try {
      const result = await action()
      if (result?.error) {
        onNotice(listError(result.error), 'error')
        return false
      }
      onNotice(success)
      onRefresh()
      return true
    } catch (error) {
      onNotice(listError(error), 'error')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function addService(serviceId) {
    const service = serviceById[serviceId]
    await run(() => pb.send('/api/trackreview/expert/services/add', { method: 'POST', body: { service_ids: [serviceId], confirm_capability: true } }), `توانایی ارائهٔ «${service?.label ?? serviceId}» تأیید و به خدمات پروفایلت اضافه شد.`)
  }

  async function status(status, reason = '') {
    await run(() => changeProjectStatus(project.id, status, reason), `وضعیت پروژه به «${statusLabels[status]}» تغییر کرد.`)
  }

  async function sendMessage(event) {
    event.preventDefault()
    const value = message.trim()
    if (value.length < 2) return onNotice('پیام باید دست‌کم ۲ نویسه داشته باشد.', 'error')
    if (await run(() => sendProjectMessage(project.id, value), 'پیام در پایگاه داده ذخیره شد.')) setMessage('')
  }

  async function sendFeedback(event) {
    event.preventDefault()
    if (feedback.description.trim().length < 20 || !feedback.title.trim() || !feedback.suggested_fix.trim() || !feedbackServices.length) return onNotice('خدمت مرتبط، عنوان، شرح حداقل ۲۰ نویسه‌ای و پیشنهاد اصلاح را کامل کن.', 'error')
    if (await run(() => submitFeedback(project.id, { ...feedback, service_types: feedbackServices }), 'فیدبک فنی در پروژه ذخیره شد و به هنرمند اعلان رفت.')) {
      setFeedback({ title: '', description: '', timestamp: '', suggested_fix: '' })
    }
  }

  async function sendOffer(event) {
    event.preventDefault()
    if (offer.message.trim().length < 15) return onNotice('پیام پیشنهاد باید دست‌کم ۱۵ نویسه باشد.', 'error')
    if (!offerServiceIds.length) return onNotice('دست‌کم یک خدمت مرتبط با پیشنهاد را انتخاب کن.', 'error')
    if (await run(() => submitOffer(project.id, offer.message, Number(offer.proposed_price || 0), offerServiceIds), 'پیشنهاد در بازارگاه ذخیره شد و به هنرمند اطلاع داده شد.')) {
      setOffer({ message: '', proposed_price: '' })
    }
  }

  async function accept(offerId) {
    await run(() => acceptOffer(offerId), 'پیشنهاد پذیرفته شد؛ تخصیص متخصص انجام شد و اعتبار دیگری کسر نشد.')
  }

  async function rate(event) {
    event.preventDefault()
    if (!review.rating) return onNotice('یک امتیاز از ۱ تا ۵ انتخاب کن.', 'error')
    if (await run(() => submitReview(project.id, Number(review.rating), review.comment), 'نظر ثبت شد و امتیاز پروفایل متخصص به‌روزرسانی شد.')) {
      setReview({ rating: '', comment: '' })
    }
  }

  async function addVersion(event) {
    event.preventDefault()
    const form = event.currentTarget
    if (!versionFile) return onNotice('برای نسخهٔ جدید یک فایل انتخاب کن.', 'error')
    if (await run(() => uploadProjectVersion(project.id, versionFile, versionDescription), 'نسخهٔ فایل در فضای پایدار PocketBase ذخیره شد.')) {
      setVersionFile(null)
      setVersionDescription('')
      form.reset()
    }
  }

  const messages = project.messages ?? []
  const files = project.files ?? []
  const feedbackItems = project.feedback ?? []
  const offers = project.offers ?? []
  const events = project.events ?? []
  let nextStep = null
  if (!isArtist && project.status === 'pending' && !isOpenProject) nextStep = <button className="button button-primary" disabled={busy} onClick={() => status('accepted')}><UiIcon name="check" />پذیرش درخواست</button>
  else if (!isArtist && ['accepted', 'waiting_for_customer', 'revision_requested'].includes(project.status)) nextStep = <button className="button button-primary" disabled={busy} onClick={() => status('in_progress')}><UiIcon name="chart" />شروع / ادامهٔ بررسی</button>
  else if (!isArtist && isOpenProject && project.status === 'pending') nextStep = <button type="button" className="button button-primary" onClick={() => scrollToProjectSection(`project-offer-${project.id}`)}><UiIcon name="send" />ثبت پیشنهاد</button>
  else if (!isArtist && ['in_progress', 'delivered'].includes(project.status)) nextStep = <button type="button" className="button button-primary" onClick={() => scrollToProjectSection(`project-feedback-${project.id}`)}><UiIcon name="message" />ثبت فیدبک</button>
  else if (isArtist && isOpenProject && project.status === 'pending' && offers.length > 0) nextStep = <button type="button" className="button button-primary" onClick={() => scrollToProjectSection(`project-offer-${project.id}`)}><UiIcon name="inbox" />بررسی پیشنهادها</button>
  else if (isArtist && ['accepted', 'in_progress', 'revision_requested'].includes(project.status)) nextStep = <button type="button" className="button button-primary" onClick={() => scrollToProjectSection(`project-version-${project.id}`)}><UiIcon name="upload" />بارگذاری نسخهٔ تازه</button>
  else if (isArtist && ['delivered', 'waiting_for_customer'].includes(project.status)) nextStep = <button className="button button-primary" disabled={busy} onClick={() => status('completed')}><UiIcon name="check" />تأیید نهایی و تکمیل</button>
  else if (isArtist && project.status === 'completed' && !project.review) nextStep = <button type="button" className="button button-primary" onClick={() => scrollToProjectSection(`project-review-${project.id}`)}><UiIcon name="user" />ثبت نظر دربارهٔ متخصص</button>

  return <article className="workspace-card backend-project-card">
    <header className="workspace-header"><div><span className={`project-status status-${project.status}`}>{statusLabels[project.status] ?? project.status}</span><h3>{project.title}</h3><p>{project.artist_name} · متخصص: {project.expert_name || 'در انتظار انتخاب'} · {new Date(project.created).toLocaleDateString('fa-IR')}</p></div><div className="workspace-category">{project.genre || 'سبک ثبت نشده'}<div className="project-service-list"><strong>خدمات موردنیاز</strong>{requiredServices.map((serviceId) => <span className={`project-service-chip${workspace === 'expert' && missingServices.includes(serviceId) ? ' is-missing' : ''}`} key={serviceId}>{serviceLabel(serviceId)}{workspace === 'expert' && missingServices.includes(serviceId) && <button type="button" disabled={busy} onClick={() => addService(serviceId)} title={`تأیید توانایی ارائهٔ ${serviceLabel(serviceId)} و افزودن به خدمات من`}>می‌توانم ارائه دهم؛ افزودن</button>}</span>)}</div></div></header>
    {nextStep && <div className="project-next-step"><div><strong>اقدام بعدی</strong><span>وضعیت فعلی: {statusLabels[project.status] ?? project.status}</span></div>{nextStep}</div>}
    {busy && <p className="project-action-status" role="status">در حال ذخیرهٔ تغییر در پایگاه داده…</p>}
    <div className="workspace-grid"><section><h4>شرح پروژه</h4><p>{project.description}</p>
      <section className="backend-project-block"><h4>فایل‌های ذخیره‌شده در PocketBase</h4>{files.length ? files.map((file) => <AudioFile key={file.id} record={file} />) : <p className="empty-inline">هنوز فایلی برای این پروژه ثبت نشده است.</p>}</section>

      {feedbackItems.length > 0 && <section className="deliverable-box"><h4>بازخورد ساختاریافتهٔ متخصص</h4>{feedbackItems.map((item) => <div key={item.id} className="backend-feedback-item"><span className="demo-stamp">{item.category}</span><h5>{item.title}</h5>{item.service_types?.length > 0 && <div className="service-list-inline">خدمت مرتبط: {toServiceIds(item.service_types).map((serviceId) => <span className="project-service-chip" key={serviceId}>{serviceLabel(serviceId)}</span>)}</div>}<p>{item.description}</p>{item.timestamp && <small>زمان ترک: {item.timestamp}</small>}<p><strong>پیشنهاد اصلاح:</strong> {item.suggested_fix}</p></div>)}</section>}

      {isArtist && isOpenProject && offers.length > 0 && <section className="backend-project-block" id={`project-offer-${project.id}`}><h4><UiIcon name="inbox" />پیشنهادهای رسیده ({offers.length})</h4>{offers.map((item) => <article className="backend-offer" key={item.id}><strong>{item.expert_name}</strong><p>{item.message}</p><div className="project-service-list"><strong>خدمات پوشش‌داده‌شده در پیشنهاد</strong>{toServiceIds(item.service_types?.length ? item.service_types : requiredServices).map((serviceId) => <span className="project-service-chip" key={serviceId}>{serviceLabel(serviceId)}</span>)}</div><small>مبلغ پیشنهادی دمو: {item.proposed_price || 'تعیین نشده'}</small>{item.status === 'pending' && <button className="button button-quiet" disabled={busy} onClick={() => accept(item.id)}><UiIcon name="check" />پذیرش این پیشنهاد و تخصیص متخصص</button>}</article>)}</section>}

      {workspace === 'expert' && project.status === 'pending' && !isOpenProject && <div className="workspace-actions"><button className="text-button" disabled={busy} onClick={() => status('rejected')}><UiIcon name="close" />رد درخواست</button></div>}

      {workspace === 'expert' && isOpenProject && project.status === 'pending' && <div id={`project-offer-${project.id}`}>{!canOfferPublicRequests ? <div className="profile-required-note"><p>برای پیشنهاد به پروژه‌های عمومی، پروفایلت باید عمومی باشد و پذیرش درخواست روشن باشد.</p><a className="text-link" href="#/expert/profile">تنظیم پروفایل متخصص ←</a></div> : offers.some((item) => item.status === 'pending') ? <p className="empty-inline">پیشنهاد تو برای این پروژه قبلاً ثبت شده است.</p> : <form className="message-form backend-offer-form" onSubmit={sendOffer}><h4>ارسال پیشنهاد به هنرمند</h4><ServicePicker value={offerServiceIds} onChange={setOfferServiceIds} allowedIds={requiredServices} label="خدمات پوشش‌داده‌شده در پیشنهاد" hint="خدمت‌های مورد تعهدت را انتخاب کن؛ انتخاب‌ها به هنرمند نمایش داده می‌شوند." max={Math.max(1, requiredServices.length)} name={`offer-services-${project.id}`} /><label className="field"><span>پیام حرفه‌ای (حداقل ۱۵ نویسه)</span><textarea required minLength="15" value={offer.message} onChange={(event) => setOffer((current) => ({ ...current, message: event.target.value }))} /></label><label className="field"><span>مبلغ پیشنهادی نمایشی (اختیاری)</span><input type="number" min="0" value={offer.proposed_price} onChange={(event) => setOffer((current) => ({ ...current, proposed_price: event.target.value }))} /></label><button className="button button-primary" disabled={busy}><UiIcon name="send" />ثبت پیشنهاد</button></form>}</div>}

      {workspace === 'expert' && ['in_progress', 'revision_requested', 'delivered'].includes(project.status) && <form id={`project-feedback-${project.id}`} className="message-form backend-feedback-form" onSubmit={sendFeedback}><h4>ثبت یک نکتهٔ فنی تازه</h4><ServicePicker value={feedbackServices} onChange={setFeedbackServices} allowedIds={feedbackServiceOptions} label="خدمت مرتبط با این بازخورد" hint="خدمت مرتبط را از خدمات پروژه یا دامنهٔ پیشنهاد پذیرفته‌شده انتخاب کن." max={Math.max(1, feedbackServiceOptions.length)} name={`feedback-services-${project.id}`} /><label className="field"><span>عنوان</span><input required maxLength="160" value={feedback.title} onChange={(event) => setFeedback((current) => ({ ...current, title: event.target.value }))} placeholder="مثلاً تداخل کیک و بیس" /></label><label className="field"><span>شرح مسئله</span><textarea required minLength="20" maxLength="4000" rows="3" value={feedback.description} onChange={(event) => setFeedback((current) => ({ ...current, description: event.target.value }))} /></label><label className="field"><span>زمان ترک (اختیاری)</span><input value={feedback.timestamp} onChange={(event) => setFeedback((current) => ({ ...current, timestamp: event.target.value }))} placeholder="مثلاً 01:12" /></label><label className="field"><span>پیشنهاد اصلاح</span><textarea required maxLength="3000" rows="3" value={feedback.suggested_fix} onChange={(event) => setFeedback((current) => ({ ...current, suggested_fix: event.target.value }))} /></label><button className="button button-primary" disabled={busy}><UiIcon name="check" />ذخیره و تحویل فیدبک</button></form>}

      {isArtist && project.status === 'delivered' && <div className="customer-delivery-actions"><form className="message-form" onSubmit={(event) => { event.preventDefault(); status('revision_requested', revision); setRevision('') }}><label className="field"><span>درخواست اصلاح (شرح دقیق)</span><textarea required minLength="5" value={revision} onChange={(event) => setRevision(event.target.value)} /></label><button className="button button-quiet" disabled={busy}>درخواست بازبینی</button></form><button className="text-button" disabled={busy} onClick={() => status('waiting_for_customer', 'هنرمند برای جزئیات بیشتر پیام فرستاد')}>درخواست توضیح از متخصص</button></div>}
      {isArtist && ['pending', 'accepted'].includes(project.status) && <button className="text-button backend-cancel-project" disabled={busy} onClick={() => status('cancelled', 'هنرمند پروژه را لغو کرد')}>لغو درخواست (اعتبار بازنمی‌گردد)</button>}
      {isArtist && ['accepted', 'in_progress', 'revision_requested'].includes(project.status) && <form id={`project-version-${project.id}`} className="message-form backend-version-form" onSubmit={addVersion}><h4>بارگذاری نسخهٔ تازه</h4><label className="field"><span>فایل MP3 یا WAV</span><input type="file" accept="audio/mpeg,audio/wav,audio/x-wav,audio/wave,.mp3,.wav" required onChange={(event) => setVersionFile(event.target.files?.[0] ?? null)} /></label><label className="field"><span>یادداشت نسخه (اختیاری)</span><input value={versionDescription} onChange={(event) => setVersionDescription(event.target.value)} maxLength="500" /></label><button className="button button-quiet" disabled={busy}>ذخیرهٔ نسخه</button></form>}
      {isArtist && project.status === 'completed' && (project.review ? <div className="backend-review-saved"><strong>نظر ثبت شد · {project.review.rating} از ۵</strong><p>{project.review.comment || 'نظر بدون توضیح ثبت شده است.'}</p></div> : <form id={`project-review-${project.id}`} className="message-form backend-review-form" onSubmit={rate}><h4>ثبت امتیاز برای متخصص</h4><label className="field"><span>امتیاز</span><select required value={review.rating} onChange={(event) => setReview((current) => ({ ...current, rating: event.target.value }))}><option value="">انتخاب از ۱ تا ۵</option>{[1, 2, 3, 4, 5].map((item) => <option key={item} value={item}>{item} از ۵</option>)}</select></label><label className="field"><span>نظر (اختیاری)</span><textarea maxLength="2000" value={review.comment} onChange={(event) => setReview((current) => ({ ...current, comment: event.target.value }))} /></label><button className="button button-quiet" disabled={busy}>ثبت نظر</button></form>)}

      <section className="project-chat backend-chat"><h4><UiIcon name="message" />گفت‌وگوی پروژه <small>ذخیره در پایگاه داده · رویداد زنده با SSE</small></h4><div className="backend-message-list">{messages.map((item) => <p className="project-message" key={item.id}><strong>{item.sender === pb.authStore.model?.id ? 'من' : isArtist ? project.expert_name || 'متخصص' : project.artist_name}:</strong> {item.message}<small>{new Date(item.created).toLocaleString('fa-IR')}{item.sender === pb.authStore.model?.id && item.read_at ? ' · خوانده شد' : ''}</small></p>)}</div>{!messages.length && <p className="empty-inline">هنوز پیامی در این پروژه نیست.</p>}{!['completed', 'cancelled', 'rejected'].includes(project.status) && <form className="inline-form" onSubmit={sendMessage}><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="پیام مرتبط با این پروژه" required minLength="2" maxLength="4000" /><button className="text-button" disabled={busy}><UiIcon name="send" />ارسال پیام</button></form>}</section>
    </section><aside><h4>اعضای پروژه</h4><p>هنرمند: {project.artist_name}</p><p>متخصص: {project.expert_name || 'تخصیص نیافته'}</p><h4>تاریخچهٔ تغییرات</h4>{events.length ? <ol className="activity-list">{events.map((item) => <li key={item.id}>{item.event_type === 'project_created' ? 'پروژه ساخته شد' : item.event_type === 'status_changed' ? `وضعیت: ${statusLabels[item.details?.from] || item.details?.from} ← ${statusLabels[item.details?.to] || item.details?.to}${item.details?.reason ? ` · ${item.details.reason}` : ''}` : item.event_type === 'feedback_delivered' ? 'فیدبک تحویل شد' : item.event_type === 'offer_accepted' ? 'پیشنهاد پذیرفته شد' : item.event_type === 'file_version_uploaded' ? 'نسخهٔ فایل بارگذاری شد' : item.event_type === 'offer_created' ? 'پیشنهاد متخصص ثبت شد' : 'رویداد پروژه ثبت شد'} · {new Date(item.created).toLocaleDateString('fa-IR')}</li>)}</ol> : <p className="empty-inline">تاریخچه‌ای ثبت نشده است.</p>}</aside></div>
  </article>
}
