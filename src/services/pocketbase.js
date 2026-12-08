import PocketBase from 'pocketbase'

export const authCollection = 'trackreview_users'
export const pocketBaseConfigured = Boolean(import.meta.env.VITE_POCKETBASE_URL) || import.meta.env.DEV
export const pocketBaseUrl = import.meta.env.VITE_POCKETBASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8090' : window.location.origin)
export const pb = new PocketBase(pocketBaseUrl)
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
