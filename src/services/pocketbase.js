import PocketBase from 'pocketbase'

export const authCollection = 'trackreview_users'
export const pocketBaseUrl = import.meta.env.VITE_POCKETBASE_URL?.trim() || ''
export const pocketBaseConfigured = Boolean(pocketBaseUrl)
export const pb = new PocketBase(pocketBaseUrl)
// PocketBase otherwise resolves an empty URL against the current site.
pb.beforeSend = (url, options) => {
  if (!pocketBaseConfigured) throw new Error('نشانی PocketBase برای این قابلیت تنظیم نشده است.')
  return { url, options }
}
// React StrictMode may start the same read twice in development; do not abort the request used by the mounted view.
pb.autoCancellation(false)

export async function checkPocketBase() {
  if (!pocketBaseConfigured) return { online: false, url: '', error: 'نشانی PocketBase برای این محیط تنظیم نشده است.' }
  try {
    await pb.health.check()
    return { online: true, url: pocketBaseUrl }
  } catch {
    return { online: false, url: pocketBaseUrl }
  }
}
