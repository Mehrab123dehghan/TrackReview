// قیمت‌ها برای سناریوی پرداخت آزمایشی‌اند؛ هیچ مبلغ واقعی دریافت نمی‌شود.
export const artistPlans = [
  { id: 'artist_free', role: 'artist', name: 'هنرمند رایگان', monthlyPrice: 0, credits: 0, rank: 0, projects: 'بدون اعتبار ساخت پروژه', features: ['ساخت حساب و پروفایل هنرمند', 'مرور متخصص‌ها و پروژه‌های عمومی', 'دریافت و بررسی پیشنهادها', 'مدیریت پایهٔ پروژه‌ها'] },
  { id: 'artist_starter', role: 'artist', name: 'هنرمند شروع', monthlyPrice: 249000, credits: 1, rank: 1, projects: '۱ اعتبار پروژه در ماه', features: ['مدیریت پروژه', 'درخواست مستقیم از متخصص', 'ثبت پروژه در بازارگاه عمومی', 'گفت‌وگو و مشاهدهٔ بازخورد ساختاریافته'] },
  { id: 'artist_pro', role: 'artist', name: 'هنرمند حرفه‌ای', monthlyPrice: 499000, credits: 3, rank: 2, projects: '۳ اعتبار پروژه در ماه', featured: true, features: ['همهٔ امکانات پلن شروع', 'نمایش اولویت‌دار پروژه در بازارگاه (دمو)', 'درخواست اصلاح', 'مدیریت و پیگیری چند پروژه'] },
  { id: 'artist_studio', role: 'artist', name: 'هنرمند استودیو', monthlyPrice: 899000, credits: 6, rank: 3, projects: '۶ اعتبار پروژه در ماه', features: ['همهٔ امکانات پلن حرفه‌ای', 'مدیریت هم‌زمان چند پروژه', 'پشتیبانی با اولویت (نمایشی)', 'ابزارهای پیشرفته‌تر مدیریت پروژه (دمو)'] },
]

export const expertPlans = [
  { id: 'expert_free', role: 'expert', name: 'متخصص رایگان', monthlyPrice: 0, credits: 0, rank: 0, projects: 'بدون هزینهٔ اشتراک', features: ['ساخت و مدیریت پروفایل', 'دریافت درخواست مستقیم', 'مرور پروژه‌های عمومی و ارسال پیشنهاد', 'مدیریت پروژه، گفت‌وگو و تحویل بازخورد'] },
  { id: 'expert_pro', role: 'expert', name: 'متخصص حرفه‌ای', monthlyPrice: 199000, credits: 0, rank: 1, projects: 'پلن اختیاری', features: ['همهٔ امکانات پلن رایگان', 'نمایش تقویت‌شدهٔ پروفایل (دمو)', 'آمار بیشتر پروفایل', 'دیده‌شدن بهتر در بازارگاه (دمو)'] },
  { id: 'expert_studio', role: 'expert', name: 'متخصص استودیو', monthlyPrice: 399000, credits: 0, rank: 2, projects: 'پلن اختیاری', features: ['همهٔ امکانات پلن حرفه‌ای', 'ابزارهای پیشرفته‌تر مدیریت پروژه (دمو)', 'بینش بیشتر از عملکرد پروفایل (دمو)', 'پشتیبانی با اولویت (نمایشی)'] },
]

export const subscriptionPlans = [...artistPlans, ...expertPlans]

export function getPlansForRole(role) {
  return role === 'expert' ? expertPlans : artistPlans
}

export function getPlanById(id) {
  return subscriptionPlans.find((plan) => plan.id === id) ?? null
}

export function getUpgradeablePlans(role, activePlanId) {
  const active = getPlanById(activePlanId)
  return getPlansForRole(role).filter((plan) => plan.monthlyPrice > 0 && (!active || plan.rank > active.rank))
}

export function formatToman(amount) {
  return new Intl.NumberFormat('fa-IR').format(amount)
}

export function getPlanPriceLabel(plan, { period = 'monthly', includePeriod = true } = {}) {
  if (!plan || plan.monthlyPrice === 0) return 'رایگان'
  const amount = period === 'annual' ? plan.monthlyPrice * 10 : plan.monthlyPrice
  const periodLabel = period === 'annual' ? 'در سال (۱۰ ماه پرداخت)' : includePeriod ? 'در ماه' : ''
  return `${formatToman(amount)} تومان${periodLabel ? ` ${periodLabel}` : ''}`
}
