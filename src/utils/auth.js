import { authCollection, pb, pocketBaseConfigured } from '../services/pocketbase.js'
import { supabase } from '../services/supabase.js'

const WORKSPACE_KEY = 'trackreview.active.workspace.v1'
const roleNames = { artist: 'هنرمند', expert: 'متخصص' }
const listeners = new Set()
let currentSession = null
let currentProfile = null
let linkedPocketBaseRecord = null
let initialization
let operationInProgress = false
let generation = 0

function publish(profile, workspace) {
  currentProfile = profile
  const record = linkedPocketBaseRecord
  const connected = Boolean(record && record.available_roles?.includes(workspace))
  currentSession = profile && workspace ? {
    userId: connected ? record.id : profile.id,
    supabaseUserId: profile.id,
    pocketBaseConnected: connected,
    pocketBaseLinked: Boolean(record),
    workspace,
    user: { ...(connected ? record : {}), id: connected ? record.id : profile.id, display_name: profile.display_name, available_roles: profile.available_roles, active_role: profile.active_role },
  } : null
  for (const listener of listeners) listener(currentSession)
  return currentSession
}

function savedWorkspace(profile) {
  let saved
  try { saved = window.localStorage.getItem(WORKSPACE_KEY) } catch { /* storage may be unavailable */ }
  return profile.available_roles.includes(saved) ? saved : profile.active_role
}

function setWorkspace(workspace) {
  try { window.localStorage.setItem(WORKSPACE_KEY, workspace) } catch { /* session still works in memory */ }
}

function requireSupabase() {
  if (!supabase) throw new Error('تنظیمات Supabase در محیط برنامه وارد نشده است.')
}

async function loadProfile(userId) {
  const { data, error, status } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (status === 0 || isNetworkError(error)) throw new Error('ارتباط با Supabase برقرار نشد. اینترنت و دسترسی به سرویس را بررسی کن و دوباره تلاش کن.')
  if (status === 429) throw new Error('درخواست‌های پروفایل بیش از حد مجاز است. کمی صبر کن و دوباره تلاش کن.')
  if (error || !data) throw new Error('پروفایل Supabase در دسترس نیست؛ تنظیمات پیشنهادی دسترسی و ساخت پروفایل باید بررسی شود.')
  if (data.account_status !== 'active') throw new Error('این حساب در حال حاضر فعال نیست.')
  return data
}

function verifyPocketBase(record, profile) {
  if (!record || record.account_status !== 'active' || record.username?.toLowerCase() !== profile.username.toLowerCase()
    || (profile.legacy_id && record.id !== profile.legacy_id)) {
    throw new Error('حساب PocketBase با پروفایل Supabase هماهنگ نیست.')
  }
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

async function connectPocketBase(profile, password, workspace, allowCreate) {
  if (!pocketBaseConfigured) throw new Error('نشانی PocketBase برای امکانات فعلی تنظیم نشده است.')
  pb.authStore.clear()
  let record
  try {
    record = (await pb.collection(authCollection).authWithPassword(profile.username, password)).record
  } catch (error) {
    if (error?.status === 0) throw new Error('PocketBase در دسترس نیست؛ اتصال امکانات فعلی برقرار نشد.')
    if (!allowCreate || profile.legacy_id || ![400, 401, 404].includes(error?.status)) {
      throw new Error('ورود به PocketBase انجام نشد. در صورت تفاوت، گذرواژه قبلی PocketBase را در فرم ورود وارد کن.')
    }
    try {
      await pb.collection(authCollection).create({
        username: profile.username, email: `${profile.username}@demo.trackreview.local`, emailVisibility: false,
        password, passwordConfirm: password, display_name: profile.display_name,
        active_role: workspace, available_roles: [workspace], account_status: 'active',
      })
      record = (await pb.collection(authCollection).authWithPassword(profile.username, password)).record
    } catch {
      throw new Error('حساب PocketBase ساخته نشد. اگر نام کاربری قبلاً وجود دارد، از گذرواژه قبلی آن استفاده کن.')
    }
  }
  return ensurePocketBaseWorkspace(record, profile, workspace)
}

async function ensurePocketBaseWorkspace(record, profile, workspace) {
  verifyPocketBase(record, profile)
  if (!(record.available_roles ?? []).includes(workspace)) {
    const result = await pb.send('/api/trackreview/activate-role', { method: 'POST', body: { role: workspace } })
    if (result.record) {
      pb.authStore.save(result.token ?? pb.authStore.token, result.record)
      record = result.record
    }
    if (!(record.available_roles ?? []).includes(workspace)) throw new Error('فعال‌سازی نقش PocketBase انجام نشد.')
  }
  await ensureRoleProfile(record, workspace)
  return record
}

async function finishLogin(user, workspace) {
  const profile = await loadProfile(user.id)
  if (!profile.available_roles.includes(workspace)) throw new Error(`این حساب نقش ${roleNames[workspace]} را ندارد.`)
  const { error } = await supabase.rpc('trackreview_set_workspace', { p_role: workspace, p_activate: false })
  if (error) throw new Error('تنظیم نقش Supabase انجام نشد؛ SQL پیشنهادی نقش را بررسی کن.')
  const updated = await loadProfile(user.id)
  linkedPocketBaseRecord = null
  pb.authStore.clear()
  setWorkspace(workspace)
  return publish(updated, workspace)
}

async function clearFailedLogin() {
  linkedPocketBaseRecord = null
  pb.authStore.clear()
  publish(null, null)
  if (supabase) await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
}

function isNetworkError(error) {
  return error?.status === 0 || /failed to fetch|fetch failed|networkerror|network request failed|load failed/i.test(error?.message ?? '')
}

function readableError(error, action = 'login') {
  if (!navigator.onLine) return 'ارتباط شبکه در دسترس نیست.'
  if (isNetworkError(error)) return 'ارتباط با Supabase برقرار نشد. اینترنت و دسترسی به سرویس را بررسی کن و دوباره تلاش کن.'
  if (error?.status === 429) return action === 'register'
    ? 'درخواست ثبت‌نام یا ارسال ایمیل موقتاً محدود شده است. کمی صبر کن و دوباره تلاش کن.'
    : 'درخواست ورود موقتاً محدود شده است. کمی صبر کن و دوباره تلاش کن.'
  if (error?.code === 'invalid_credentials' || error?.message === 'Invalid login credentials') return 'ایمیل یا گذرواژه درست نیست.'
  if (error?.message === 'Email not confirmed') return 'ابتدا ایمیل حساب را تأیید کن.'
  return error?.message || 'ورود انجام نشد؛ دوباره تلاش کن.'
}

export function getAuthSession() { return currentSession }

export function getAuthAccounts() {
  return currentSession ? [{ userId: currentSession.userId, roles: currentSession.user.available_roles, user: currentSession.user }] : []
}

export function onAuthChange(callback) {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

async function restoreSession() {
  const attempt = ++generation
  if (!supabase) return publish(null, null)
  try {
    const { data, error } = await supabase.auth.getSession()
    if (error || !data.session) {
      if (attempt === generation) {
        linkedPocketBaseRecord = null
        pb.authStore.clear()
        return publish(null, null)
      }
      return null
    }
    const profile = await loadProfile(data.session.user.id)
    const workspace = savedWorkspace(profile)
    // Restore only the local link here. PocketBase validates its token when a
    // PocketBase-backed feature is used; Supabase session restoration is independent.
    linkedPocketBaseRecord = null
    if (pocketBaseConfigured && pb.authStore.isValid) {
      try {
        verifyPocketBase(pb.authStore.model, profile)
        linkedPocketBaseRecord = pb.authStore.model
      } catch { pb.authStore.clear() }
    }
    if (attempt === generation) return publish(profile, workspace)
  } catch {
    if (attempt === generation) { linkedPocketBaseRecord = null; return publish(null, null) }
  }
  return null
}

export function initializeAuth() {
  if (!initialization) {
    if (supabase) supabase.auth.onAuthStateChange((event, authSession) => {
      if (event === 'SIGNED_OUT') {
        generation++
        linkedPocketBaseRecord = null
        pb.authStore.clear()
        publish(null, null)
      } else if (event === 'SIGNED_IN' && !operationInProgress) {
        setTimeout(async () => {
          await initialization
          if (!operationInProgress && currentSession?.supabaseUserId !== authSession?.user.id) await restoreSession()
        }, 0)
      }
    })
    initialization = restoreSession()
  }
  return initialization
}

// Supabase's browser client processes the confirmation fragment during initialization.
// The query marker survives removal of the tokens and keeps the hash router separate.
export async function consumeEmailConfirmation() {
  const url = new URL(window.location.href)
  if (url.searchParams.get('auth_callback') !== 'signup') return null
  let error
  try {
    if (!supabase) throw new Error('تنظیمات Supabase در دسترس نیست.')
    const initialized = await supabase.auth.initialize()
    if (initialized.error) throw initialized.error
    if (!currentSession) throw new Error('نشست یا پروفایل بازیابی نشد؛ دوباره وارد حساب شو.')
  } catch {
    error = 'تأیید یا بازیابی نشست انجام نشد. اگر ایمیل تأیید شده است، دوباره وارد حساب شو.'
  }
  for (const key of ['auth_callback', 'code', 'error', 'error_code', 'error_description']) url.searchParams.delete(key)
  url.hash = ''
  window.history.replaceState(window.history.state, '', url.toString())
  return error ? { error } : { session: currentSession }
}

export async function login(email, password, workspace) {
  if (operationInProgress) return { error: 'درخواست احراز هویت در حال انجام است.' }
  operationInProgress = true
  generation++
  let signedIn = false
  try {
    requireSupabase()
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
    signedIn = true
    const session = await finishLogin(data.user, workspace)
    return { session }
  } catch (error) {
    if (signedIn) await clearFailedLogin()
    return { error: readableError(error) }
  } finally { operationInProgress = false }
}

export async function register({ email, username, password, displayName, workspace }) {
  if (operationInProgress) return { error: 'درخواست احراز هویت در حال انجام است.' }
  const normalizedUsername = username.trim().toLowerCase()
  const name = displayName.trim()
  if (!/^[a-z0-9_-]{3,24}$/.test(normalizedUsername)) return { error: 'نام کاربری باید ۳ تا ۲۴ حرف انگلیسی، عدد، خط تیره یا زیرخط باشد.' }
  if (password.length < 8 || name.length < 2 || !['artist', 'expert'].includes(workspace)) return { error: 'اطلاعات ثبت‌نام معتبر نیست.' }
  operationInProgress = true
  generation++
  let signedIn = false
  try {
    requireSupabase()
    const redirectOrigin = import.meta.env.DEV ? window.location.origin : 'https://track-review-two.vercel.app'
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: {
      emailRedirectTo: `${redirectOrigin}/?auth_callback=signup`,
      data: { username: normalizedUsername, display_name: name, requested_role: workspace },
    } })
    if (error) throw error
    if (!data.session) return { pendingConfirmation: true }
    signedIn = true
    return { session: await finishLogin(data.user, workspace) }
  } catch (error) {
    if (signedIn) await clearFailedLogin()
    return { error: readableError(error, 'register') }
  } finally { operationInProgress = false }
}

async function changeWorkspace(userId, workspace, activate) {
  if (!currentSession || currentSession.userId !== userId || !['artist', 'expert'].includes(workspace)) return { error: 'حساب یا نقش معتبر نیست.' }
  if (!activate && !currentProfile.available_roles.includes(workspace)) return { error: 'این نقش هنوز فعال نشده است.' }
  try {
    const { error } = await supabase.rpc('trackreview_set_workspace', { p_role: workspace, p_activate: activate })
    if (error) throw error
    const profile = await loadProfile(currentSession.supabaseUserId)
    setWorkspace(workspace)
    return { session: publish(profile, workspace) }
  } catch (error) { return { error: readableError(error) } }
}

export function activateWorkspaceRole(userId, workspace) { return changeWorkspace(userId, workspace, true) }
export function switchWorkspace(userId, workspace) { return changeWorkspace(userId, workspace, false) }

// Only PocketBase-backed features request this separate connection.
export async function linkPocketBase(password = '') {
  if (!currentSession || !currentProfile) return { error: 'ابتدا وارد حساب Supabase شو.' }
  if (!pocketBaseConfigured) return { error: 'این قابلیت به نشانی تنظیم‌شده PocketBase نیاز دارد.' }
  try {
    const workspace = currentSession.workspace
    let record
    if (!password && linkedPocketBaseRecord && pb.authStore.isValid) {
      const refreshed = await pb.collection(authCollection).authRefresh()
      record = await ensurePocketBaseWorkspace(refreshed.record, currentProfile, workspace)
    } else {
      if (!password) return { error: 'گذرواژه PocketBase را وارد کن.' }
      record = await connectPocketBase(currentProfile, password, workspace, true)
    }
    linkedPocketBaseRecord = record
    return { session: publish(currentProfile, workspace) }
  } catch (error) {
    linkedPocketBaseRecord = null
    pb.authStore.clear()
    return { error: readableError(error) }
  }
}

export async function updateDisplayName(name) {
  if (!currentSession) return { error: 'ابتدا وارد حساب شو.' }
  try {
    const displayName = name.trim()
    if (displayName.length < 2 || displayName.length > 100) return { error: 'نام نمایشی معتبر نیست.' }
    const { data, error } = await supabase.from('profiles').update({ display_name: displayName })
      .eq('id', currentSession.supabaseUserId).select().single()
    if (error) throw error
    const workspace = currentSession.workspace
    publish(data, workspace)
    if (linkedPocketBaseRecord) {
      try {
        const record = await pb.collection(authCollection).update(linkedPocketBaseRecord.id, { display_name: displayName })
        pb.authStore.save(pb.authStore.token, record)
        linkedPocketBaseRecord = record
      } catch {
        return { error: 'نام در Supabase ذخیره شد، اما هماهنگی PocketBase انجام نشد. دوباره تلاش کن.' }
      }
    }
    publish(data, workspace)
    return { ok: true }
  } catch (error) { return { error: readableError(error) } }
}

export async function logout() {
  operationInProgress = true
  generation++
  try {
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) throw error
    }
    pb.authStore.clear()
    linkedPocketBaseRecord = null
    try { window.localStorage.removeItem(WORKSPACE_KEY) } catch { /* storage may be unavailable */ }
    publish(null, null)
    return { ok: true }
  } catch (error) { return { error: readableError(error) } }
  finally { operationInProgress = false }
}
