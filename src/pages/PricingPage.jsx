import { useState } from 'react'
import { formatToman, getPlansForRole } from '../data/subscriptionPlans.js'

export default function PricingPage({ account }) {
  const [role, setRole] = useState('artist')
  const plans = getPlansForRole(role)
  const workspaceLabel = role === 'artist' ? 'هنرمند' : 'متخصص'
  const planHref = !account ? `#/login/${role}` : account.roles.includes(role) ? `#/${role}/subscription` : `#/activate/${role}`

  return <section className="pricing-page section-wrap">
    <div className="eyebrow">اشتراک‌های دمو · قیمت‌ها به تومان در ماه</div>
    <h1>پلنی متناسب با مسیر کارت انتخاب کن.</h1>
    <p className="pricing-intro">مبالغ و تأیید خرید فقط برای نمایش سناریوی دانشگاهی هستند؛ هیچ پرداخت یا اطلاعات بانکی واقعی دریافت نمی‌شود.</p>
    <div className="pricing-role-tabs" role="tablist" aria-label="انتخاب نوع حساب">
      <button type="button" role="tab" aria-selected={role === 'artist'} className={role === 'artist' ? 'active' : ''} onClick={() => setRole('artist')}>پلن‌های هنرمند</button>
      <button type="button" role="tab" aria-selected={role === 'expert'} className={role === 'expert' ? 'active' : ''} onClick={() => setRole('expert')}>پلن‌های متخصص</button>
    </div>
    {role === 'expert' && <p className="expert-plan-note">ثبت‌نام متخصص رایگان است. پلن‌های پولی اختیاری‌اند و برای دریافت یا تکمیل پروژه لازم نیستند.</p>}
    <div className={`plan-grid ${role === 'expert' ? 'expert-plan-grid' : ''}`}>{plans.map((plan) => <article className={`plan-card ${plan.featured ? 'plan-featured' : ''}`} key={plan.id}>
      {plan.featured && <span className="plan-badge">محبوب‌ترین پلن</span>}
      <h2>{plan.name}</h2>
      <strong className="plan-price">{plan.monthlyPrice ? `${formatToman(plan.monthlyPrice)} تومان` : 'رایگان'}{plan.monthlyPrice > 0 && <small> / ماه</small>}</strong>
      <p className="plan-credit">{role === 'artist' ? `${plan.credits} اعتبار ساخت پروژه در ماه` : plan.projects}</p>
      <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
      <span className="plan-capacity">{plan.projects}</span>
      <a className={`button ${plan.featured ? 'button-primary' : 'button-quiet'}`} href={planHref}>{!account ? `ورود / ثبت‌نام ${workspaceLabel}` : account.roles.includes(role) ? `مدیریت پلن ${workspaceLabel}` : `فعال‌کردن نقش ${workspaceLabel}`}</a>
    </article>)}</div>
    <p className="hypothetical-note">پرداخت آزمایشی است و هیچ مبلغی دریافت نمی‌شود. فعال‌سازی پلن و تغییر اعتبار فقط در PocketBase ثبت می‌شود؛ تمدید خودکار ماهانه پیاده‌سازی نشده و تمدید باید دستی تأیید شود.</p>
  </section>
}
