// قیمت‌ها و اعتبارها فقط سناریوی فرضی برای کارگاه دانشگاهی هستند.
export const subscriptionPlans = [
  { id: 'free', name: 'رایگان', monthlyPrice: 0, credits: 0, projects: 'مرور متخصص‌ها', features: ['ساخت حساب نمایشی', 'مشاهدهٔ پروفایل و نمونه‌کار', 'بدون اعتبار ثبت درخواست'] },
  { id: 'creator', name: 'سازنده', monthlyPrice: 200000, credits: 12, projects: '۱ پروژهٔ فعال', features: ['۱۲ اعتبار فرضی در ماه', 'ثبت درخواست بازخورد', 'مدیریت پروژه‌ها'] },
  { id: 'pro', name: 'حرفه‌ای', monthlyPrice: 450000, credits: 30, projects: 'چند پروژهٔ فعال', features: ['۳۰ اعتبار فرضی در ماه', 'مدیریت چند پروژه', 'پیگیری بازبینی‌ها'], featured: true },
  { id: 'studio', name: 'استودیو', monthlyPrice: 900000, credits: 70, projects: 'گردش‌کار تیمی', features: ['۷۰ اعتبار فرضی در ماه', 'ظرفیت بالاتر پروژه', 'مناسب کارگاه‌های تولیدی'] },
]

export function formatToman(amount) {
  return new Intl.NumberFormat('fa-IR').format(amount)
}
