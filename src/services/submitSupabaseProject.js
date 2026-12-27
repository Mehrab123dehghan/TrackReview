import { supabase } from './supabase.js'
import { validateAudioFile } from './marketplace.js'

export async function uploadAndSubmitProject({ userId, requestId, file, title, description, genre, services, onProgress }) {
  const bucket = import.meta.env.VITE_SUPABASE_AUDIO_BUCKET?.trim()
  if (!supabase || !bucket) throw new Error('نام فضای ذخیره فایل در تنظیمات برنامه وارد نشده است.')
  const validation = validateAudioFile(file)
  if (validation) throw new Error(validation)
  const fileType = file.name.split('.').pop().toLowerCase()
  const path = `${userId}/${requestId}/track.${fileType}`
  onProgress('در حال ارسال فایل…')
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: fileType === 'mp3' ? 'audio/mpeg' : 'audio/wav',
    upsert: false,
  })
  // A retry can reuse the same uploaded file after a response was lost.
  if (uploadError && !['Duplicate', 'ResourceAlreadyExists'].includes(uploadError.error)
    && uploadError.statusCode !== '409') {
    throw new Error('ارسال فایل انجام نشد. اتصال و تنظیمات فضای ذخیره را بررسی کن.')
  }
  onProgress('در حال ثبت پروژه و اعتبار…')
  const { data, error } = await supabase.rpc('trackreview_create_project', {
    p_request_id: requestId, p_title: title.trim(), p_description: description.trim(),
    p_genre: genre.trim(), p_services: services, p_file_path: path,
    p_file_name: file.name, p_file_type: fileType, p_file_size: file.size,
  })
  if (error) throw new Error(error.message || 'ثبت پروژه انجام نشد. دوباره تلاش کن.')
  return data
}
