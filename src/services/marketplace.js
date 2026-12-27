import { pb, pocketBaseConfigured } from './pocketbase.js'

const MAX_AUDIO_SIZE = 50 * 1024 * 1024
const ALLOWED_AUDIO = new Set(['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/wave'])

function reportable(error) {
  return error?.response?.message
    || error?.response?.data?.message
    || error?.data?.message
    || error?.originalError?.message
    || error?.message
    || (typeof error === 'string' ? error : '')
    || 'درخواست به سرور نرسید؛ اتصال PocketBase را بررسی کن.'
}

export async function loadWorkspaceData(workspace, userId) {
  if (!pocketBaseConfigured) throw new Error('نشانی PocketBase در محیط فعلی تنظیم نشده است.')
  await pb.send('/api/trackreview/subscriptions/ensure-free', { method: 'POST', body: { role: workspace } })
  const projectFilter = workspace === 'artist'
    ? `artist = "${userId}"`
    : `selected_expert = "${userId}" || (request_type = "open" && status = "pending")`
  const tasks = [
    pb.collection('projects').getFullList({ filter: projectFilter, sort: '-updated' }),
    pb.collection('notifications').getList(1, 20, { filter: `recipient = "${userId}"`, sort: '-created' }),
  ]
  if (workspace === 'artist') {
    tasks.push(pb.collection('expert_profiles').getFullList({ filter: 'profile_visibility = "public"', sort: '-average_rating' }))
  } else {
    tasks.push(pb.collection('expert_profiles').getFirstListItem(`user = "${userId}"`).catch((error) => error?.status === 404 ? null : Promise.reject(error)))
    tasks.push(pb.collection('project_offers').getFullList({ filter: `expert = "${userId}"`, sort: '-created' }))
  }
  tasks.push(pb.collection('subscriptions').getList(1, 20, { filter: `artist = "${userId}"`, sort: '-created' }))
  tasks.push(pb.collection('credit_transactions').getList(1, 50, { filter: `artist = "${userId}"`, sort: '-created' }))

  const results = await Promise.all(tasks)
  const [projects, notifications] = results
  const related = await Promise.all(projects.map(async (project) => {
    const isUnassignedOpenRequest = workspace === 'expert' && project.request_type === 'open' && !project.selected_expert
    const [files, messages, feedback, events, offers, reviews] = await Promise.all([
      pb.collection('project_files').getFullList({ filter: `project = "${project.id}"`, sort: 'version_number' }),
      isUnassignedOpenRequest ? Promise.resolve([]) : pb.collection('messages').getFullList({ filter: `project = "${project.id}"`, sort: 'created' }),
      isUnassignedOpenRequest ? Promise.resolve([]) : pb.collection('feedback').getFullList({ filter: `project = "${project.id}"`, sort: 'created' }),
      isUnassignedOpenRequest ? Promise.resolve([]) : pb.collection('project_events').getFullList({ filter: `project = "${project.id}"`, sort: '-created' }),
      workspace === 'artist'
        ? pb.collection('project_offers').getFullList({ filter: `project = "${project.id}"`, sort: '-created' })
        : pb.collection('project_offers').getFullList({ filter: `project = "${project.id}" && expert = "${userId}"`, sort: '-created' }),
      isUnassignedOpenRequest ? Promise.resolve([]) : pb.collection('reviews').getFullList({ filter: `project = "${project.id}"` }),
    ])
    return { ...project, files, messages, feedback, events, offers, review: reviews[0] ?? null }
  }))

  const user = pb.authStore.model
  const artistProfilePromise = workspace === 'artist'
    ? pb.collection('artist_profiles').getFirstListItem(`user = "${userId}"`).catch((error) => error?.status === 404 ? null : Promise.reject(error))
    : Promise.resolve(null)
  const artistProfile = await artistProfilePromise
  const subscriptionIndex = workspace === 'artist' ? 3 : 4
  const transactionIndex = subscriptionIndex + 1
  const subscriptions = results[subscriptionIndex].items
  const activeSubscription = subscriptions.find((item) => item.role === workspace && item.plan_id && item.status === 'active' && new Date(item.expires_at) > new Date()) ?? null

  return {
    user,
    projects: related,
    notifications: notifications.items,
    expertProfiles: workspace === 'artist' ? results[2] : [],
    ownExpertProfile: workspace === 'expert' ? results[2] : null,
    artistProfile,
    activeSubscription,
    subscriptions,
    transactions: results[transactionIndex].items.filter((item) => item.role === workspace),
    offers: workspace === 'expert' ? results[3] : [],
  }
}

export function validateAudioFile(file) {
  if (!file) return 'برای درخواست یک فایل صوتی انتخاب کن.'
  const extension = file.name.split('.').pop().toLowerCase()
  if (!['mp3', 'wav'].includes(extension)) return 'در نسخهٔ V1 فقط فایل MP3 و WAV پشتیبانی می‌شود.'
  if (file.size <= 0 || file.size > MAX_AUDIO_SIZE) return 'حجم فایل باید بیشتر از صفر و حداکثر ۵۰ مگابایت باشد.'
  if (file.type && !ALLOWED_AUDIO.has(file.type)) return 'نوع فایل با MP3 یا WAV سازگار نیست.'
  return ''
}

export async function createProject(input, file, { onUploadProgress, signal } = {}) {
  const fileError = validateAudioFile(file)
  if (fileError) return { error: fileError }
  const form = new FormData()
  for (const [key, value] of Object.entries(input)) {
    if (Array.isArray(value)) value.forEach((item) => form.append(key, String(item ?? '')))
    else form.append(key, String(value ?? ''))
  }
  form.append('file', file, file.name)
  form.append('version_description', 'نسخهٔ اولیه')
  return new Promise((resolve) => {
    const request = new XMLHttpRequest()
    const finish = (result) => {
      signal?.removeEventListener('abort', abortRequest)
      resolve(result)
    }
    const abortRequest = () => request.abort()
    request.open('POST', pb.buildURL('/api/trackreview/projects'))
    request.setRequestHeader('Accept', 'application/json')
    if (pb.authStore.token) request.setRequestHeader('Authorization', pb.authStore.token)
    request.upload.addEventListener('progress', (event) => onUploadProgress?.(event))
    request.addEventListener('load', () => {
      let payload = {}
      try { payload = request.responseText ? JSON.parse(request.responseText) : {} } catch { payload = {} }
      if (request.status >= 200 && request.status < 300) return finish(payload)
      finish({ error: payload?.message || payload?.data?.message || `ثبت پروژه ناموفق بود (کد ${request.status}).` })
    })
    request.addEventListener('error', () => finish({ error: 'ارتباط با سرور برقرار نشد؛ اتصال PocketBase را بررسی کن.' }))
    request.addEventListener('abort', () => finish({ error: 'ارسال فایل لغو شد.' }))
    if (signal?.aborted) return abortRequest()
    signal?.addEventListener('abort', abortRequest, { once: true })
    request.send(form)
  })
}

export async function createDemoSubscription(planId, idempotencyKey) {
  try { return await pb.send('/api/trackreview/subscriptions/demo', { method: 'POST', body: { plan_id: planId, idempotency_key: idempotencyKey } }) } catch (error) { return { error: reportable(error) } }
}

export async function loadLegacyActiveSubscription(userId, role) {
  const result = await pb.collection('subscriptions').getList(1, 20, {
    filter: pb.filter('artist = {:user} && role = {:role} && status = "active"', { user: userId, role }),
    sort: '-created',
  })
  return result.items.find((item) => item.expires_at && new Date(item.expires_at) > new Date()) ?? null
}

export async function changeProjectStatus(projectId, status, reason = '') {
  try { return await pb.send(`/api/trackreview/projects/${projectId}/transition`, { method: 'POST', body: { status, reason } }) } catch (error) { return { error: reportable(error) } }
}

export async function sendProjectMessage(projectId, message) {
  try { return await pb.send(`/api/trackreview/projects/${projectId}/messages`, { method: 'POST', body: { message } }) } catch (error) { return { error: reportable(error) } }
}

export async function submitFeedback(projectId, feedback) {
  try { return await pb.send(`/api/trackreview/projects/${projectId}/feedback`, { method: 'POST', body: feedback }) } catch (error) { return { error: reportable(error) } }
}

export async function uploadProjectVersion(projectId, file, versionDescription) {
  const fileError = validateAudioFile(file)
  if (fileError) return { error: fileError }
  const form = new FormData()
  form.append('file', file, file.name)
  form.append('version_description', versionDescription)
  try { return await pb.send(`/api/trackreview/projects/${projectId}/files`, { method: 'POST', body: form }) } catch (error) { return { error: reportable(error) } }
}

export async function submitOffer(projectId, message, proposedPrice, serviceTypes = []) {
  try { return await pb.send(`/api/trackreview/projects/${projectId}/offers`, { method: 'POST', body: { message, proposed_price: proposedPrice, service_types: serviceTypes } }) } catch (error) { return { error: reportable(error) } }
}

export async function acceptOffer(offerId) {
  try { return await pb.send(`/api/trackreview/offers/${offerId}/accept`, { method: 'POST' }) } catch (error) { return { error: reportable(error) } }
}

export async function submitReview(projectId, rating, comment) {
  try { return await pb.send(`/api/trackreview/projects/${projectId}/reviews`, { method: 'POST', body: { rating, comment } }) } catch (error) { return { error: reportable(error) } }
}

export async function markNotificationRead(notification) {
  try { return await pb.collection('notifications').update(notification.id, { is_read: true }) } catch (error) { return { error: reportable(error) } }
}

export async function getProtectedAudioUrl(fileRecord) {
  const token = await pb.files.getToken()
  return pb.files.getURL(fileRecord, fileRecord.file, { token })
}

export function subscribeToProjectMessages(projectId, onMessage, onError) {
  return pb.collection('messages').subscribe('*', (event) => {
    if (event.record.project === projectId) onMessage(event)
  }).catch(onError)
}

export function listError(error) {
  return reportable(error)
}
