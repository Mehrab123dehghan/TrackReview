export default function LandingPage({ account }) {
  const target = (workspace) => {
    if (!account) return `#/login/${workspace}`
    if (account.roles.includes(workspace)) return `#/${workspace}/dashboard`
    return `#/activate/${workspace}`
  }

  return <div className="landing-page section-wrap">
    <section className="landing-intro">
      <div className="eyebrow"><span className="eyebrow-dot" /> TrackReview · بازخوردی برای قدم بعدی</div>
      <h1>هر ترک، یک مسیر روشن<br /><span>از شنیدن تا بهترشدن.</span></h1>
      <p>بازارگاه بازخورد موسیقی برای هنرمندانی که دنبال نظر تخصصی‌اند و متخصصانی که می‌خواهند تجربه‌شان را به کار بگیرند.</p>
      <div className="landing-actions"><a className="button button-quiet" href="#/pricing">دیدن پلن‌ها</a><a className="text-link" href="#/business">پروندهٔ تحلیلی پروژه ←</a></div>
    </section>
    <section className="entry-grid" aria-label="انتخاب مسیر ورود">
      <article className="entry-card artist-entry"><span className="entry-icon" aria-hidden="true">♫</span><span className="eyebrow">برای سازندگان موسیقی</span><h2>من هنرمندم</h2><p>متخصص موسیقی پیدا کن، درخواست بررسی ثبت کن و فیدبک ترک‌هایت را در پروژه‌ها دنبال کن.</p><a className="button button-primary" href={target('artist')}>{account?.roles.includes('artist') ? 'ورود به پنل هنرمند' : account ? 'فعال‌کردن پنل هنرمند' : 'ورود به پنل هنرمند'} <span aria-hidden="true">←</span></a><a className="entry-secondary" href="#/register/artist">ساخت حساب هنرمند</a></article>
      <article className="entry-card expert-entry"><span className="entry-icon" aria-hidden="true">◉</span><span className="eyebrow">برای حرفه‌ای‌های موسیقی</span><h2>من متخصصم</h2><p>تخصصت را معرفی کن، درخواست‌های مرتبط را ببین و روند فیدبک پروژه‌ها را مدیریت کن.</p><a className="button button-primary" href={target('expert')}>{account?.roles.includes('expert') ? 'ورود به پنل متخصص' : account ? 'فعال‌کردن پنل متخصص' : 'ورود به پنل متخصص'} <span aria-hidden="true">←</span></a><a className="entry-secondary" href="#/register/expert">ساخت حساب متخصص</a></article>
    </section>
    <section className="landing-footnote"><span>طرح دانشگاهی · پرداخت دمو</span><p>حساب، درخواست، اعتبار و فایل صوتی در PocketBase ذخیره می‌شوند. پروفایل‌های نمونه ساختگی‌اند و پلن‌ها و مبالغ هیچ پرداخت واقعی ندارند.</p></section>
  </div>
}
