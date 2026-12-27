import { useRef, useState } from 'react'
import ServicePicker from './ServicePicker.jsx'
import { validateAudioFile } from '../services/marketplace.js'
import { uploadAndSubmitProject } from '../services/submitSupabaseProject.js'

export default function SupabaseProjectDraft({ userId, onCreated }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [genre, setGenre] = useState('')
  const [services, setServices] = useState([])
  const [file, setFile] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const submitting = useRef(false)
  const fileInput = useRef(null)

  function chooseFile(next) {
    if (!next) return
    const error = validateAudioFile(next)
    if (error) { setFile(null); setMessage(error); return }
    if (file !== next) requestId.current = crypto.randomUUID()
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
      await uploadAndSubmitProject({ userId, requestId: requestId.current, file, title, description, genre, services, onProgress: setMessage })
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
    <fieldset disabled={busy}>
    <label className="field"><span>عنوان پروژه</span><input required minLength="2" maxLength="120" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <label className="field"><span>سبک موسیقی</span><input maxLength="80" value={genre} onChange={(event) => setGenre(event.target.value)} /></label>
    <ServicePicker value={services} onChange={setServices} label="خدمات موردنیاز" max={5} name="supabase-project-services" />
    <label className="field"><span>شرح پروژه</span><textarea required minLength="20" maxLength="5000" rows="4" value={description} onChange={(event) => setDescription(event.target.value)} /></label>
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
