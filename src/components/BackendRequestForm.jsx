import { useMemo, useRef, useState } from 'react'
import { createProject, listError, validateAudioFile } from '../services/marketplace.js'
import ServicePicker from './ServicePicker.jsx'
import { serviceById } from '../data/services.js'

function newRequestKey() {
  return globalThis.crypto?.randomUUID?.() ?? `request-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export default function BackendRequestForm({ experts, balance, preferredServiceIds = [], onCreated, onNotice }) {
  const [requestType, setRequestType] = useState('direct')
  const [expertId, setExpertId] = useState('')
  const [serviceTypes, setServiceTypes] = useState(() => preferredServiceIds.slice(0, 5))
  const [title, setTitle] = useState('')
  const [genre, setGenre] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(null)
  const [dragging, setDragging] = useState(false)
  const uploadController = useRef(null)
  const requestKey = useRef(newRequestKey())

  const selectedExpert = experts.find((profile) => profile.user === expertId)
  const supportedServices = useMemo(() => {
    const previousServiceNames = Object.keys(selectedExpert?.service_prices ?? {})
    const names = selectedExpert?.services?.length ? selectedExpert.services : previousServiceNames.length ? previousServiceNames : selectedExpert?.specialties ?? []
    return new Set(names.map((name) => String(name).toLowerCase()))
  }, [selectedExpert])
  const selectedServices = serviceTypes.map((id) => serviceById[id]).filter(Boolean)

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    const fileError = validateAudioFile(file)
    if (fileError) return setError(fileError)
    if (title.trim().length < 2 || description.trim().length < 20 || serviceTypes.length === 0) return setError('عنوان، دست‌کم یک خدمت و شرح حداقل ۲۰ نویسه‌ای را کامل کن.')
    if (requestType === 'direct' && !selectedExpert) return setError('متخصص را انتخاب کن. اگر خدمتی در پروفایل او ثبت نباشد، متخصص می‌تواند همان‌جا با تأیید توانایی‌اش آن را اضافه کند.')
    if (balance < 1) return setError('اعتبار پروژه کافی نیست؛ ابتدا پلن هنرمند را فعال یا ارتقا بده.')

    setBusy(true)
    const controller = new AbortController()
    uploadController.current = controller
    setUploadProgress(0)
    let result
    try { result = await createProject({
      idempotency_key: requestKey.current,
      title: title.trim(),
      description: description.trim(),
      genre,
      service_type: serviceTypes[0],
      service_types: serviceTypes,
      request_type: requestType,
      selected_expert: requestType === 'direct' ? expertId : '',
    }, file, { signal: controller.signal, onUploadProgress: (event) => {
      if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100))
    } }) } catch (uploadError) { result = { error: uploadError } }
    setBusy(false)
    uploadController.current = null
    if (result.error) {
      setUploadProgress(null)
      const cancelled = controller.signal.aborted
      onNotice?.(cancelled ? 'ارسال فایل لغو شد. فایل انتخاب‌شده باقی مانده است.' : listError(result.error), cancelled ? 'warning' : 'error')
      return setError(cancelled ? 'ارسال متوقف شد؛ فایل انتخاب‌شده را نگه داشته‌ای و می‌توانی دوباره تلاش کنی.' : 'ارسال ناموفق بود. جزئیات خطا در اعلان پایین صفحه آمده است.')
    }
    setUploadProgress(100)
    setTitle('')
    setGenre('')
    setDescription('')
    setFile(null)
    setServiceTypes([])
    setExpertId('')
    form.reset()
    requestKey.current = newRequestKey()
    onCreated(result.alreadyProcessed ? 'این درخواست قبلاً ثبت شده بود؛ پروژه و اعتبار دوباره ایجاد نشد.' : requestType === 'direct' ? 'پروژه ثبت شد؛ یک اعتبار پروژه کسر شد و درخواست برای متخصص ارسال شد.' : 'پروژهٔ عمومی ثبت شد؛ یک اعتبار پروژه کسر شد و متخصصان می‌توانند پیشنهاد بفرستند.')
  }

  function chooseFile(nextFile) {
    if (!nextFile) return
    const validationError = validateAudioFile(nextFile)
    if (validationError) { setFile(null); setError(validationError); return }
    setError('')
    setFile(nextFile)
  }

  return <form className="request-form backend-request-form" onSubmit={submit}>
    <div className="form-heading"><div><div className="eyebrow">پروژهٔ تازه · ذخیره در PocketBase</div><h3>۱. ترک و نیازت را معرفی کن</h3></div><span className="required-hint">برای ارسال درخواست، متخصص مستقیم یا بازارگاه عمومی را انتخاب کن.</span></div>
    <div className="backend-form-grid">
    <label className="field"><span>نوع درخواست</span><select value={requestType} onChange={(event) => { setRequestType(event.target.value); setExpertId('') }}><option value="direct">ارسال مستقیم به متخصص</option><option value="open">انتشار در بازارگاه عمومی</option></select><small className="field-help">مستقیم: فقط متخصص انتخاب‌شده درخواست را می‌بیند. عمومی: متخصصان واجد شرایط می‌توانند درخواست را ببینند و پیشنهاد بدهند.</small></label>
      {requestType === 'direct' && <label className="field"><span>متخصص</span><select value={expertId} onChange={(event) => setExpertId(event.target.value)} required><option value="">انتخاب متخصص</option>{experts.filter((item) => item.accepting_requests).map((item) => <option key={item.id} value={item.user}>{item.display_name} · {item.average_rating ? `${item.average_rating} ★` : 'بدون امتیاز ثبت‌شده'}</option>)}</select></label>}
      <div className="field backend-field-wide"><ServicePicker value={serviceTypes} onChange={setServiceTypes} label="خدمات موردنیاز پروژه" hint="خدمت‌های موردنیاز را از فهرست مشخص کن؛ متخصص درخواست مستقیم می‌تواند خدمتِ ثبت‌نشده را پس از تأیید توانایی اضافه کند." max={5} name="project-services" />{selectedExpert && selectedServices.length > 0 && <div className="service-match-note">{selectedServices.map((service) => <span key={service.id} className={supportedServices.has(service.id) || supportedServices.has(service.label.toLowerCase()) || service.aliases.some((alias) => supportedServices.has(alias.toLowerCase())) ? 'service-supported' : 'service-unmatched'}>{service.label} · {supportedServices.has(service.id) || supportedServices.has(service.label.toLowerCase()) || service.aliases.some((alias) => supportedServices.has(alias.toLowerCase())) ? 'در پروفایل متخصص هست' : 'متخصص پس از بررسی می‌تواند اضافه کند'}</span>)}</div>}</div>
      <label className="field"><span>عنوان پروژه</span><input value={title} onChange={(event) => setTitle(event.target.value)} required minLength="2" maxLength="120" /></label>
      <label className="field"><span>سبک موسیقی (اختیاری)</span><input value={genre} onChange={(event) => setGenre(event.target.value)} maxLength="80" placeholder="مثلاً پاپ" /><small className="field-help">فقط برای توصیف پروژه نمایش داده می‌شود و در پیدا شدن متخصص یا دسترسی به پروژه اثری ندارد.</small></label>
      <label className="field backend-field-wide"><span>شرح مسئله و چیزی که می‌خواهی بررسی شود</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} required minLength="20" maxLength="5000" rows="4" placeholder="مثلاً در کورس، کیک و بیس روی هم می‌افتند. تعادل و وضوح را بررسی کن." /></label>
      <div className="field backend-field-wide"><span>۲. فایل ترک</span><label className={`audio-dropzone${dragging ? ' is-dragging' : ''}${file ? ' has-file' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files?.[0]) }}>
        <input type="file" accept="audio/mpeg,audio/wav,audio/x-wav,audio/wave,.mp3,.wav" onChange={(event) => chooseFile(event.target.files?.[0])} required={!file} />
        <span className="audio-drop-icon" aria-hidden="true">＋</span><strong>{file ? file.name : 'فایل صوتی را اینجا رها کن یا برای انتخاب کلیک کن'}</strong><small>{file ? `${(file.size / 1024 / 1024).toFixed(1)} مگابایت · MP3/WAV` : 'فرمت‌های MP3 و WAV · حداکثر ۵۰ مگابایت'}</small>
      </label>{file && !busy && <button className="text-button" type="button" onClick={() => { setFile(null); setUploadProgress(null) }}>حذف فایل انتخاب‌شده</button>}
      {busy && <div className="upload-status" role="status"><span>در حال ارسال امن فایل به PocketBase… {uploadProgress == null ? '' : `${uploadProgress}٪`}</span><div className="upload-progress"><i style={uploadProgress == null ? undefined : { width: `${uploadProgress}%` }} /></div><button className="text-button" type="button" onClick={() => uploadController.current?.abort()}>لغو ارسال</button></div>}</div>
    </div>
    <div className="form-bottom"><p>مانده: {balance} اعتبار پروژه. ثبت پروژهٔ مستقیم یا عمومی یک اعتبار مصرف می‌کند؛ پیام، اصلاح و پذیرش پیشنهاد اعتبار اضافه نمی‌خواهد. فایل MP3/WAV به ذخیره‌سازی پایدار PocketBase ارسال می‌شود و فقط اعضای پروژه دسترسی دارند.</p><button className="button button-primary" type="submit" disabled={busy || balance < 1 || serviceTypes.length === 0}>{busy ? 'در حال ذخیره…' : balance < 1 ? 'اعتبار پروژه کافی نیست' : 'ثبت پروژه و بارگذاری ترک ←'}</button></div>
    {error && <p className="storage-error" role="alert">{error}{file && !busy && <button className="text-button" type="button" onClick={(event) => { event.preventDefault(); event.currentTarget.form.requestSubmit() }}>تلاش دوباره</button>}</p>}
  </form>
}
