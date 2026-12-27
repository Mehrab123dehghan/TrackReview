import { useCallback, useEffect, useState } from 'react'
import { DemoPlans } from '../pages/MvpPage.jsx'
import { activateSupabaseDemoPlan, loadSupabaseSubscriptions } from '../services/supabaseSubscriptions.js'
import { loadLegacyActiveSubscription } from '../services/marketplace.js'

export default function SupabaseSubscriptionWorkspace({ userId, legacyUserId, role, notify }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    try {
      let result = await loadSupabaseSubscriptions(userId, role, false)
      if (!result.activeSubscription && legacyUserId) {
        const legacy = await loadLegacyActiveSubscription(legacyUserId, role)
        if (legacy && legacy.plan_id !== `${role}_free`) {
          throw new Error('اشتراک پولی آزمایشی قبلی در PocketBase وجود دارد. برای حفظ اعتبار باقی‌مانده، انتقال آن باید پیش از فعال‌سازی در Supabase انجام شود.')
        }
      }
      if (!result.activeSubscription) result = await loadSupabaseSubscriptions(userId, role)
      setData(result)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [userId, legacyUserId, role])

  useEffect(() => { void Promise.resolve().then(refresh) }, [refresh])
  if (error) return <div className="empty-state" role="alert"><p>{error}</p><button className="button button-quiet" onClick={refresh}>تلاش دوباره</button></div>
  if (!data) return <p role="status">در حال دریافت اشتراک و اعتبار…</p>
  return <DemoPlans data={data} role={role} source="Supabase" onNotice={notify} onRefresh={refresh}
    activatePlan={(planId) => activateSupabaseDemoPlan(userId, planId)} />
}
