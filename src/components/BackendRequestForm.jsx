import { useMemo, useRef, useState } from 'react'
import { createProject, listError, validateAudioFile } from '../services/marketplace.js'

function newRequestKey() {
  return globalThis.crypto?.randomUUID?.() ?? `request-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export default function BackendRequestForm({ experts, balance, onCreated }) {
  const [requestType, setRequestType] = useState('direct')
  const [expertId, setExpertId] = useState('')
  const [serviceType, setServiceType] = useState('')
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
  const serviceOptions = useMemo(() => {
    const previousServiceNames = Object.keys(selectedExpert?.service_prices ?? {})
    const names = selectedExpert?.services?.length ? selectedExpert.services : previousServiceNames.length ? previousServiceNames : selectedExpert?.specialties ?? []
    return names.map((name) => ({ name }))
  }, [selectedExpert])
  const selectedService = serviceOptions.find((item) => item.name === serviceType)

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    const fileError = validateAudioFile(file)
    if (fileError) return setError(fileError)
    if (title.trim().length < 2 || description.trim().length < 20 || !genre || !serviceType) return setError('عنوان، سبک، نوع خدمت و شرح حداقل ۲۰ نویسه‌ای را کامل کن.')
    if (requestType === 'direct' && (!selectedExpert || !selectedService)) return setError('متخصص و یکی از خدمات ثبت‌شده در پروفایلش را انتخاب کن.')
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
      service_type: serviceType,
      request_type: requestType,
      selected_expert: requestType === 'direct' ? expertId : '',
    }, file, { signal: controller.signal, onUploadProgress: (event) => {
      if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100))
    } }) } catch (uploadError) { result = { error: uploadError } }
    setBusy(false)
    uploadController.current = null
    if (result.error) {
      setUploadProgress(null)
      return setError(controller.signal.aborted ? 'ارسال فایل لغو شد. فایل را نگه دار و دوباره تلاش کن.' : listError(result.error))
    }
    setUploadProgress(100)
    setTitle('')
    setGenre('')
    setDescription('')
    setFile(null)
    setServiceType('')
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
      <label className="field"><span>نوع درخواست</span><select value={requestType} onChange={(event) => { setRequestType(event.target.value); setExpertId(''); setServiceType('') }}><option value="direct">ارسال مستقیم به متخصص</option><option value="open">انتشار در بازارگاه عمومی</option></select></label>
      {requestType === 'direct' && <label className="field"><span>متخصص</span><select value={expertId} onChange={(event) => { setExpertId(event.target.value); setServiceType('') }} required><option value="">انتخاب متخصص</option>{experts.filter((item) => item.accepting_requests).map((item) => <option key={item.id} value={item.user}>{item.display_name} · {item.average_rating ? `${item.average_rating} ★` : 'بدون امتیاز ثبت‌شده'}</option>)}</select></label>}
      <label className="field"><span>خدمت موردنیاز</span>{requestType === 'direct' ? <select value={serviceType} onChange={(event) => setServiceType(event.target.value)} required><option value="">انتخاب خدمت</option>{serviceOptions.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select> : <input value={serviceType} onChange={(event) => setServiceType(event.target.value)} placeholder="مثلاً میکس یا مسترینگ" required maxLength="80" />}</label>
      <label className="field"><span>عنوان پروژه</span><input value={title} onChange={(event) => setTitle(event.target.value)} required minLength="2" maxLength="120" /></label>
      <label className="field"><span>سبک موسیقی</span><input value={genre} onChange={(event) => setGenre(event.target.value)} required maxLength="80" placeholder="مثلاً پاپ" /></label>
      <label className="field backend-field-wide"><span>شرح مسئله و چیزی که می‌خواهی بررسی شود</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} required minLength="20" maxLength="5000" rows="4" placeholder="مثلاً در کورس، کیک و بیس روی هم می‌افتند. تعادل و وضوح را بررسی کن." /></label>
      <div className="field backend-field-wide"><span>۲. فایل ترک</span><label className={`audio-dropzone${dragging ? ' is-dragging' : ''}${file ? ' has-file' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files?.[0]) }}>
        <input type="file" accept="audio/mpeg,audio/wav,audio/x-wav,audio/wave,.mp3,.wav" onChange={(event) => chooseFile(event.target.files?.[0])} required={!file} />
        <span className="audio-drop-icon" aria-hidden="true">＋</span><strong>{file ? file.name : 'فایل صوتی را اینجا رها کن یا برای انتخاب کلیک کن'}</strong><small>{file ? `${(file.size / 1024 / 1024).toFixed(1)} مگابایت · MP3/WAV` : 'فرمت‌های MP3 و WAV · حداکثر ۵۰ مگابایت'}</small>
      </label>{file && !busy && <button className="text-button" type="button" onClick={() => { setFile(null); setUploadProgress(null) }}>حذف فایل انتخاب‌شده</button>}
      {busy && <div className="upload-status" role="status"><span>در حال ارسال امن فایل به PocketBase… {uploadProgress == null ? '' : `${uploadProgress}٪`}</span><div className="upload-progress"><i style={uploadProgress == null ? undefined : { width: `${uploadProgress}%` }} /></div><button className="text-button" type="button" onClick={() => uploadController.current?.abort()}>لغو ارسال</button></div>}</div>
    </div>
    <div className="form-bottom"><p>مانده: {balance} اعتبار پروژه. ثبت پروژهٔ مستقیم یا عمومی یک اعتبار مصرف می‌کند؛ پیام، اصلاح و پذیرش پیشنهاد اعتبار اضافه نمی‌خواهد. فایل MP3/WAV به ذخیره‌سازی پایدار PocketBase ارسال می‌شود و فقط اعضای پروژه دسترسی دارند.</p><button className="button button-primary" type="submit" disabled={busy || balance < 1 || (requestType === 'direct' && !selectedService)}>{busy ? 'در حال ذخیره…' : balance < 1 ? 'اعتبار پروژه کافی نیست' : 'ثبت پروژه و بارگذاری ترک ←'}</button></div>
    {error && <p className="storage-error" role="alert">{error}{file && !busy && <button className="text-button" type="button" onClick={(event) => { event.preventDefault(); event.currentTarget.form.requestSubmit() }}>تلاش دوباره</button>}</p>}
  </form>
}
