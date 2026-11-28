import { useState } from 'react'
import { formatToman, subscriptionPlans } from '../data/subscriptionPlans.js'
import { activateSubscription, getActiveSubscription } from '../utils/storage.js'

export default function SubscriptionPlans({ database, user, balance, onActivated }) {
  const [selectedPlan, setSelectedPlan] = useState('creator')
  const [notice, setNotice] = useState('')
  const active = getActiveSubscription(database, user.id)
  const activePlan = subscriptionPlans.find((plan) => plan.id === active?.planId)

  function confirmPlan() {
    if (selectedPlan === 'free') return setNotice('طرح رایگان فقط برای مرور متخصص‌هاست و اعتبار درخواست ندارد.')
    const checkoutId = globalThis.crypto?.randomUUID?.() ?? `checkout-${Date.now()}`
    const result = activateSubscription(user.id, selectedPlan, checkoutId)
    if (!result.subscription) return setNotice(result.error || 'فعال‌سازی آزمایشی ناموفق بود.')
    setNotice('اشتراک نمایشی فعال شد و اعتبار به حساب همین مرورگر اضافه شد؛ هیچ پولی دریافت نشد.')
    onActivated()
  }

  return <section className="subscription-section section-wrap" id="plans">
    <div className="section-heading"><div><div className="eyebrow">طرح‌های پیشنهادی · تراکنش کاملاً شبیه‌سازی‌شده</div><h2>اعتبار ماهانه به‌جای درخواست نامحدود.</h2><p>هر بازبینی انسانی زمان متخصص را می‌گیرد؛ سقف اعتبار کمک می‌کند ظرفیت خدمت و هزینه‌ها قابل‌برنامه‌ریزی باشد.</p></div><div className="credit-balance"><span>ماندهٔ این حساب</span><strong>{balance} اعتبار</strong>{activePlan && <small>طرح فعال: {activePlan.name}</small>}</div></div>
    <div className="plan-grid">{subscriptionPlans.map((plan) => <article className={`plan-card ${plan.featured ? 'plan-featured' : ''} ${selectedPlan === plan.id ? 'plan-selected' : ''}`} key={plan.id}>
      {plan.featured && <span className="plan-badge">پیشنهاد دمو</span>}<h3>{plan.name}</h3><strong className="plan-price">{plan.monthlyPrice ? `${formatToman(plan.monthlyPrice)} تومان` : 'رایگان'}<small>{plan.monthlyPrice ? ' / ماه فرضی' : ''}</small></strong><p className="plan-credit">{plan.credits} اعتبار ماهانهٔ فرضی</p><ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul><small className="plan-capacity">{plan.projects}</small><button type="button" className={selectedPlan === plan.id ? 'button button-primary' : 'button button-quiet'} onClick={() => { setSelectedPlan(plan.id); setNotice('') }}>{selectedPlan === plan.id ? 'انتخاب شده' : 'انتخاب طرح'}</button>
    </article>)}</div>
    <div className="simulated-checkout"><div><span className="demo-stamp">درگاه آزمایشی</span><h3>تأیید فعال‌سازی «{subscriptionPlans.find((plan) => plan.id === selectedPlan)?.name}»</h3><p>در این مرحله هیچ اطلاعات بانکی وارد نمی‌کنی. با تأیید، فقط رکورد فرضی اشتراک و اعتبار در LocalStorage ثبت می‌شود.</p></div><button type="button" className="button button-primary" onClick={confirmPlan}>تأیید خرید آزمایشی</button></div>
    {notice && <p className="success-banner" role="status">{notice}</p>}
    <p className="hypothetical-note">قیمت‌ها و تعداد اعتبارها اعداد فرضی برای نمایش سازوکارند؛ قیمت بازار یا درآمد واقعی نیستند. فعال‌سازی دوباره، در دمو یک تخصیص تازه اعتبار اضافه می‌کند؛ تمدید خودکار ماهانه ساخته نشده است.</p>
  </section>
}
