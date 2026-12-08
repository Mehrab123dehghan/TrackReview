import { authCollection, pb, pocketBaseConfigured } from '../services/pocketbase.js'

const WORKSPACE_KEY = 'trackreview.active.workspace.v1'
const roleNames = { artist: 'هنرمند', expert: 'متخصص' }

function normalizeWorkspace(value, record = pb.authStore.model) {
  const roles = record?.available_roles ?? []
  if (roles.includes(value)) return value
  if (roles.includes(record?.active_role)) return record.active_role
  return roles[0] ?? null
}

export function getAuthSession() {
  const record = pb.authStore.model
  if (!pb.authStore.isValid || !record?.id) return null
  let requested = 'artist'
  try { requested = window.localStorage.getItem(WORKSPACE_KEY) || record.active_role || 'artist' } catch { requested = record.active_role || 'artist' }
  const workspace = normalizeWorkspace(requested, record)
  return workspace ? { userId: record.id, workspace, user: record } : null
}

export function getAuthAccounts() {
  const session = getAuthSession()
  return session ? [{ userId: session.userId, roles: session.user.available_roles ?? [], user: session.user }] : []
}

function setWorkspace(workspace) {
  try { window.localStorage.setItem(WORKSPACE_KEY, workspace) } catch { /* auth token remains managed by PocketBase SDK */ }
}

async function ensureRoleProfile(record, workspace) {
  const collection = workspace === 'artist' ? 'artist_profiles' : 'expert_profiles'
  try {
    await pb.collection(collection).getFirstListItem(`user = "${record.id}"`)
    return
  } catch (error) {
    if (error?.status !== 404) throw error
  }

  const base = { user: record.id }
  const profile = workspace === 'artist'
    ? { ...base, biography: '', preferred_genres: [], social_links: {} }
    : { ...base, display_name: record.display_name, professional_title: '', biography: '', specialties: [], music_genres: [], portfolio_items: [], service_prices: {}, accepting_requests: false, profile_visibility: 'private' }
  await pb.collection(collection).create(profile)
}

function friendlyError(error) {
  const status = error?.status ?? error?.response?.status
  if (!navigator.onLine) return 'ارتباط شبکه در دسترس نیست. اتصال اینترنت را بررسی کن.'
  if (status === 0 || (status == null && error?.originalError)) return 'PocketBase در دسترس نیست. ابتدا سرور محلی را طبق README اجرا کن.'
  if (status === 400 && error?.data?.username) return 'این نام کاربری قبلاً ثبت شده یا قالب آن معتبر نیست.'
  if (status === 400 && error?.data?.password) return 'گذرواژه باید دست‌کم ۸ نویسه داشته باشد.'
  if (status === 400 && error?.data) return 'اطلاعات فرم با قواعد سرور هماهنگ نیست؛ فیلدها را بررسی کن.'
  if (status === 400) return 'ثبت‌نام با قواعد PocketBase رد شد؛ تنظیمات ثبت‌نام سرور را بررسی کن.'
  if (status === 401) return 'نام کاربری یا گذرواژه درست نیست.'
  return error?.message || 'ارتباط با سرور انجام نشد؛ دوباره تلاش کن.'
}

export async function login(username, password, workspace) {
  if (!pocketBaseConfigured) return { error: 'نشانی PocketBase تنظیم نشده است؛ VITE_POCKETBASE_URL را در تنظیمات استقرار اضافه کن.' }
  try {
    const result = await pb.collection(authCollection).authWithPassword(username.trim(), password)
    const user = result.record
    if (user.account_status !== 'active') {
      pb.authStore.clear()
      return { error: 'این حساب در حال حاضر فعال نیست.' }
    }
    if (!(user.available_roles ?? []).includes(workspace)) {
      pb.authStore.clear()
      return { error: `این حساب نقش ${roleNames[workspace]} را ندارد. ابتدا با نقش ثبت‌شده وارد شو.` }
    }
    setWorkspace(workspace)
    await ensureRoleProfile(user, workspace)
    return { account: { userId: user.id, user, roles: user.available_roles }, session: { userId: user.id, workspace, user } }
  } catch (error) {
    return { error: friendlyError(error) }
  }
}

export async function register({ username, password, displayName, workspace }) {
  const normalizedUsername = username.trim().toLowerCase()
  const name = displayName.trim()
  if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(normalizedUsername)) return { error: 'نام کاربری باید ۳ تا ۲۴ حرف انگلیسی، عدد یا . _ - باشد.' }
  if (password.length < 8) return { error: 'گذرواژه باید دست‌کم ۸ نویسه داشته باشد.' }
  if (name.length < 2 || !['artist', 'expert'].includes(workspace)) return { error: 'نام نمایشی یا نقش انتخاب‌شده معتبر نیست.' }
  if (!pocketBaseConfigured) return { error: 'نشانی PocketBase تنظیم نشده است؛ VITE_POCKETBASE_URL را در تنظیمات استقرار اضافه کن.' }

  try {
    const user = await pb.collection(authCollection).create({
      username: normalizedUsername,
      email: `${normalizedUsername}@demo.trackreview.local`,
      emailVisibility: false,
      password,
      passwordConfirm: password,
      display_name: name,
      active_role: workspace,
      available_roles: [workspace],
      account_status: 'active',
    })
    await pb.collection(authCollection).authWithPassword(normalizedUsername, password)
    await ensureRoleProfile(user, workspace)
    setWorkspace(workspace)
    return { user, session: { userId: user.id, workspace, user } }
  } catch (error) {
    return { error: friendlyError(error) }
  }
}

export async function activateWorkspaceRole(userId, workspace) {
  const user = pb.authStore.model
  if (!user || user.id !== userId || !['artist', 'expert'].includes(workspace)) return { error: 'حساب یا نقش انتخاب‌شده معتبر نیست.' }
  if ((user.available_roles ?? []).includes(workspace)) return switchWorkspace(userId, workspace)

  try {
    const result = await pb.send('/api/trackreview/activate-role', { method: 'POST', body: { role: workspace } })
    if (result.record) pb.authStore.save(result.token ?? pb.authStore.token, result.record)
    await ensureRoleProfile(pb.authStore.model, workspace)
    setWorkspace(workspace)
    return { session: { userId, workspace, user: pb.authStore.model } }
  } catch (error) {
    return { error: friendlyError(error) }
  }
}

export async function switchWorkspace(userId, workspace) {
  const user = pb.authStore.model
  if (!user || user.id !== userId || !(user.available_roles ?? []).includes(workspace)) return { error: 'این حساب هنوز این نقش را در سرور فعال نکرده است.' }
  try {
    const result = await pb.send('/api/trackreview/switch-role', { method: 'POST', body: { role: workspace } })
    if (result.record) pb.authStore.save(result.token ?? pb.authStore.token, result.record)
    setWorkspace(workspace)
    return { session: { userId, workspace, user: pb.authStore.model } }
  } catch (error) { return { error: friendlyError(error) } }
}

export function logout() {
  pb.authStore.clear()
  try { window.localStorage.removeItem(WORKSPACE_KEY) } catch { /* logout already cleared the SDK session */ }
  return true
}

export function onAuthChange(callback) {
  return pb.authStore.onChange(() => callback(getAuthSession()))
}
