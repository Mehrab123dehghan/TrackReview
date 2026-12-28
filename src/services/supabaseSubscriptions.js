import { supabase } from './supabase.js'

function requestKey(userId, planId) {
  const storageKey = `trackreview:demo-plan:${userId}:${planId}`
  let id = localStorage.getItem(storageKey)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(storageKey, id)
  }
  return { id, storageKey }
}

export async function activateSupabaseDemoPlan(userId, planId) {
  try {
    if (!supabase) throw new Error('اتصال Supabase در دسترس نیست.')
    const { id, storageKey } = requestKey(userId, planId)
    const { data, error } = await supabase.rpc('trackreview_activate_demo_subscription', {
      p_plan_id: planId, p_request_key: id,
    })
    if (error) throw new Error(error.message)
    localStorage.removeItem(storageKey)
    return { subscriptionId: data }
  } catch (error) {
    return { error: error.message || 'فعال‌سازی آزمایشی انجام نشد.' }
  }
}

export async function loadSupabaseSubscriptions(userId, role, ensureFree = true) {
  if (!supabase || !['artist', 'expert'].includes(role)) throw new Error('حساب معتبر در دسترس نیست.')
  async function read() {
    const [subscriptions, transactions] = await Promise.all([
      supabase.from('subscriptions').select('*').eq('user_id', userId).eq('role', role).order('created', { ascending: false }),
      supabase.from('credit_transactions').select('*').eq('user_id', userId).eq('role', role).order('created', { ascending: false }).limit(50),
    ])
    if (subscriptions.error) {
      const { code, message } = subscriptions.error
      throw new Error(`دریافت اشتراک انجام نشد${code ? ` (${code})` : ''}: ${message || 'خطای نامشخص'}`)
    }
    const items = subscriptions.data ?? []
    return {
      subscriptions: items,
      activeSubscription: items.find((item) => item.status === 'active' && item.expires_at && new Date(item.expires_at) > new Date()) ?? null,
      transactions: transactions.data ?? [],
      historyError: transactions.error
        ? `دریافت تاریخچه اعتبار انجام نشد${transactions.error.code ? ` (${transactions.error.code})` : ''}: ${transactions.error.message || 'خطای نامشخص'}`
        : '',
    }
  }
  let result = await read()
  if (ensureFree && !result.activeSubscription && !result.historyError) {
    const activation = await activateSupabaseDemoPlan(userId, `${role}_free`)
    if (activation.error) throw new Error(activation.error)
    result = await read()
  }
  return result
}
