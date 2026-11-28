import { useRef, useState } from 'react'
import { categories } from '../data/reviewers.js'

const initialValues = { track: '', genre: '', category: '', details: '' }
const allowedExtensions = /\.(mp3|wav|m4a|aac|ogg|flac)$/i
const allowedMimeTypes = new Set(['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/flac', 'audio/x-flac'])

function validate(values) {
  const errors = {}
  if (values.track.trim().length < 2) errors.track = 'نام ترک را با دست‌کم ۲ نویسه وارد کن.'
  if (!values.genre) errors.genre = 'سبک قطعه را انتخاب کن.'
  if (!values.category) errors.category = 'یک دستهٔ بازخورد انتخاب کن.'
  if (values.details.trim().length < 20) errors.details = 'برای راهنمایی بهتر، توضیحت را دست‌کم ۲۰ نویسه بنویس.'
  return errors
}

export default function RequestForm({ reviewer, currentUser, balance, onSaved }) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [saveError, setSaveError] = useState('')
  const [audio, setAudio] = useState(null)
  const [audioError, setAudioError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submitLock = useRef(false)

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: '' }))
    setSaveError('')
  }

  function chooseAudio(file) {
    setAudio(file)
    if (!file) return setAudioError('')
    if (!allowedExtensions.test(file.name) && !allowedMimeTypes.has(file.type)) return setAudioError('فقط فایل صوتی MP3، WAV، M4A، AAC، OGG یا FLAC قابل انتخاب است.')
    if (file.size > 8 * 1024 * 1024) return setAudioError('حجم فایل برای دمو نباید بیشتر از ۸ مگابایت باشد.')
    setAudioError('')
  }

  function submit(event) {
    event.preventDefault()
    const nextErrors = validate(values)
    if (!reviewer) nextErrors.reviewer = 'ابتدا از بازارگاه یک متخصص انتخاب کن.'
    if (reviewer && values.category && !reviewer.categories.includes(values.category)) nextErrors.category = 'این متخصص این دستهٔ بازخورد را ارائه نمی‌کند؛ متخصص دیگری انتخاب کن.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length || audioError || submitLock.current) return
    if (!audio) { setAudioError('برای ثبت درخواست، نام فایل صوتی را در این دمو انتخاب کن.'); return }
    submitLock.current = true
    setSubmitting(true)
    const request = {
      id: globalThis.crypto?.randomUUID?.() ?? `demo-${Date.now()}`,
      artist: currentUser.name,
      track: values.track.trim(),
      genre: values.genre,
      category: values.category,
      details: values.details.trim(),
      reviewerId: reviewer.id,
      reviewerName: reviewer.name,
      customerId: currentUser.id,
      expertUserId: `expert-${reviewer.id}`,
      credits: reviewer.credits,
      createdAt: new Date().toISOString(),
      audioName: audio.name,
      audioType: audio.type || 'audio/unknown',
      audioSize: audio.size,
      audioStored: false,
    }
    const result = onSaved(request)
    submitLock.current = false
    setSubmitting(false)
    if (!result?.project) {
      setSaveError(result?.error || 'درخواست ثبت نشد. لطفاً دوباره بررسی کن.')
      return
    }
    setValues(initialValues)
    setAudio(null)
    setErrors({})
    setAudioError('')
    event.currentTarget.reset()
  }

  return (
    <form className="request-form" onSubmit={submit} noValidate>
      <div className="form-heading"><div><div className="eyebrow">یک درخواست مشخص</div><h3>دربارهٔ ترکت بگو</h3></div><span className="required-hint">همهٔ موارد ستاره‌دار الزامی‌اند</span></div>
      {reviewer ? <div className="chosen-reviewer-note">متخصص انتخاب‌شده: <strong>{reviewer.name}</strong><span>هزینه: {reviewer.credits} اعتبار · مانده: {balance} اعتبار</span></div> : <p className="form-note">ثبت درخواست نیازمند انتخاب متخصص و داشتن اعتبار کافی است.</p>}
      {errors.reviewer && <small className="field-error">{errors.reviewer}</small>}
      <div className="form-grid">
        <label className="field"><span>نام ترک <b>*</b></span><input value={values.track} onChange={(event) => change('track', event.target.value)} placeholder="نام نسخهٔ دمو یا ترک" aria-invalid={Boolean(errors.track)} />{errors.track && <small className="field-error">{errors.track}</small>}</label>
        <label className="field"><span>سبک موسیقی <b>*</b></span><select value={values.genre} onChange={(event) => change('genre', event.target.value)} aria-invalid={Boolean(errors.genre)}><option value="">انتخاب کن</option>{['پاپ', 'هیپ‌هاپ', 'الکترونیک', 'راک', 'R&B', 'آلترناتیو', 'سایر'].map((genre) => <option key={genre}>{genre}</option>)}</select>{errors.genre && <small className="field-error">{errors.genre}</small>}</label>
        <label className="field"><span>موضوع بازخورد <b>*</b></span><select value={values.category} onChange={(event) => change('category', event.target.value)} aria-invalid={Boolean(errors.category)}><option value="">انتخاب کن</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select>{errors.category && <small className="field-error">{errors.category}</small>}</label>
        <label className="field field-wide"><span>دقیقاً دوست داری چه چیزی بررسی شود؟ <b>*</b></span><textarea value={values.details} onChange={(event) => change('details', event.target.value)} rows="4" placeholder="مثلاً: در کورس، رابطهٔ کیک و بیس را بررسی کن و بگو کدام بخش‌های تنظیم باعث شلوغی شده‌اند." aria-invalid={Boolean(errors.details)} />{errors.details && <small className="field-error">{errors.details}</small>}</label>
        <label className="field field-wide"><span>انتخاب فایل صوتی برای ثبت مرجع <b>*</b></span><input type="file" accept="audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/ogg,audio/flac,.mp3,.wav,.m4a,.aac,.ogg,.flac" onChange={(event) => chooseAudio(event.target.files?.[0] ?? null)} />{audio && !audioError && <small>{audio.name} · {(audio.size / 1024 / 1024).toFixed(1)} مگابایت</small>}{audioError && <small className="field-error">{audioError}</small>}</label>
      </div>
      <div className="form-bottom"><p>نام و مشخصات فایل در درخواست ذخیره می‌شود؛ خود فایل به سرور یا متخصص منتقل نمی‌شود. ذخیره‌سازی فقط روی همین مرورگر است.</p><button className="button button-primary submit-request" type="submit" disabled={submitting || !reviewer || balance < (reviewer?.credits ?? 0)}>{balance < (reviewer?.credits ?? 0) ? 'اعتبار کافی نیست' : 'ثبت درخواست و کسر اعتبار'} <span aria-hidden="true">←</span></button></div>
      {saveError && <p className="storage-error" role="alert">{saveError}</p>}
    </form>
  )
}
