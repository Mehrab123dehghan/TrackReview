import { useEffect, useRef, useState } from 'react'
import ServicePicker from './ServicePicker.jsx'
import { validateAudioFile } from '../services/marketplace.js'
import { uploadAndSubmitProject } from '../services/submitSupabaseProject.js'
import { clearSubmissionDraft, hashAudioFile, readSubmissionDraft, saveSubmissionDraft } from '../services/projectSubmissionDraft.js'
import { findSubmittedProject } from '../services/supabaseProjects.js'

export default function SupabaseProjectDraft({ userId, onCreated }) {
  const [pending, setPending] = useState(() => readSubmissionDraft(userId))
  const [title, setTitle] = useState(pending?.title ?? '')
  const [description, setDescription] = useState(pending?.description ?? '')
  const [genre, setGenre] = useState(pending?.genre ?? '')
  const [services, setServices] = useState(pending?.services ?? [])
  const [file, setFile] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const requestId = useRef(pending?.requestId ?? crypto.randomUUID())
  const submitting = useRef(false)
  const fileInput = useRef(null)

  useEffect(() => {
    const saved = readSubmissionDraft(userId)
    if (!saved) return
    let active = true
    findSubmittedProject(userId, saved.requestId).then((id) => {
      if (!active || !id || submitting.current || requestId.current !== saved.requestId) return
      clearSubmissionDraft(userId, saved.requestId)
      setPending(null)
      setTitle('')
      setDescription('')
      setGenre('')
      setServices([])
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      requestId.current = crypto.randomUUID()
      setMessage('پروژه قبلاً ثبت شده است. فهرست پروژه‌ها را تازه‌سازی کن.')
    }).catch(() => {
      if (active) setMessage('نتیجه درخواست قبلی مشخص نیست. شناسه حفظ شده است؛ همان فایل را برای تلاش مجدد انتخاب کن.')
    })
    return () => { active = false }
  }, [userId])

  function chooseFile(next) {
    if (!next) return
    const error = validateAudioFile(next)
    if (error) { setFile(null); setMessage(error); return }
    setFile(next)
    setMessage('')
  }

  async function review(event) {
    event.preventDefault()
    if (submitting.current) return
    if (!services.length || !file) return setMessage('حداقل یک خدمت و یک فایل صوتی انتخاب کن.')
    submitting.current = true
    setBusy(true)
    try {
      const fileHash = await hashAudioFile(file)
      const draft = { requestId: requestId.current, title, description, genre, services, fileHash, fileName: file.name }
      const saved = readSubmissionDraft(userId)
      if (saved && JSON.stringify(saved) !== JSON.stringify(draft)) {
        throw new Error('درخواست قبلی هنوز تعیین تکلیف نشده است. برای تلاش مجدد همان اطلاعات و فایل را استفاده کن.')
      }
      saveSubmissionDraft(userId, draft)
      setPending(draft)
      await uploadAndSubmitProject({ userId, requestId: requestId.current, file, title, description, genre, services, onProgress: setMessage })
      clearSubmissionDraft(userId, requestId.current)
      setPending(null)
      setTitle('')
      setDescription('')
      setGenre('')
      setServices([])
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      requestId.current = crypto.randomUUID()
      setMessage('پروژه عمومی ثبت شد و یک اعتبار مصرف شد.')
      onCreated?.()
    } catch (error) {
      setMessage(error.message || 'ثبت پروژه انجام نشد. برای تلاش دوباره همین فرم را نگه دار.')
    } finally { submitting.current = false; setBusy(false) }
  }

  return <form className="settings-panel" onSubmit={review}>
    <h2>ثبت پروژه عمومی</h2>
    <p>پس از ارسال فایل و ثبت پروژه، یک اعتبار پروژه مصرف می‌شود.</p>
    {pending && <p className="field-help">شناسه درخواست حفظ شده است. اگر صفحه تازه شد، همان فایل را دوباره انتخاب کن.</p>}
    <fieldset disabled={busy}>
    <fieldset disabled={!!pending}>
    <label className="field"><span>عنوان پروژه</span><input required minLength="2" maxLength="120" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <label className="field"><span>سبک موسیقی</span><input maxLength="80" value={genre} onChange={(event) => setGenre(event.target.value)} /></label>
    <ServicePicker value={services} onChange={setServices} label="خدمات موردنیاز" max={5} name="supabase-project-services" />
    <label className="field"><span>شرح پروژه</span><textarea required minLength="20" maxLength="5000" rows="4" value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    </fieldset>
    <label className="field audio-dropzone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]) }}>
      <span>انتخاب یا رها کردن فایل MP3 یا WAV تا ۵۰ مگابایت</span>
      <input ref={fileInput} type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" onChange={(event) => chooseFile(event.target.files[0])} />
      {file && <small>{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</small>}
    </label>
    <button className="button button-primary">{busy ? 'در حال ثبت…' : 'ثبت پروژه و ارسال فایل'}</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </form>
}
