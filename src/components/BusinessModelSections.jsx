import { useState } from 'react'
import { formatToman, subscriptionPlans } from '../data/subscriptionPlans.js'

const canvas = [
  { id: 'segments', title: 'بخش‌های مشتری', place: 'canvas-segments', text: 'هنرمندان مستقل، خواننده‌ها، رپرها، بیت‌میکرها، تهیه‌کننده‌ها، آهنگسازها و تنظیم‌کننده‌ها در سمت تقاضا؛ میکس‌انجینیرها، مسترینگ‌انجینیرها و منتقدهای موسیقی در سمت عرضه.' },
  { id: 'value', title: 'ارزش پیشنهادی', place: 'canvas-value', text: 'برای هنرمند: یافتن متخصص و فیدبک اجرایی در یک گردش‌کار منظم. برای متخصص: دیده‌شدن تخصص، جذب درخواست مرتبط و مدیریت کار در فضای پروژه.' },
  { id: 'channels', title: 'کانال‌ها', place: 'canvas-channels', text: 'وب‌سایت و صفحهٔ پروفایل، جست‌وجوی بازارگاه، شبکه‌های اجتماعی موسیقی، انجمن‌های سازندگان و معرفی همتا به همتا؛ اثربخشی این کانال‌ها باید آزموده شود.' },
  { id: 'relationships', title: 'ارتباط با مشتری', place: 'canvas-relationships', text: 'داشبورد جدا برای هنرمند و متخصص، فضای خصوصی هر پروژه، اعلان وضعیت، پشتیبانی، مدیریت اشتراک و امتیاز پس از تحویل.' },
  { id: 'revenue', title: 'جریان درآمد', place: 'canvas-revenue', text: 'پیشنهاد اولیه: اشتراک ماهانه با تعداد اعتبار معین. افزونه‌های اختیاری می‌توانند بعداً بررسی شوند؛ قیمت و تناسب این مدل هنوز اعتبارسنجی نشده است.' },
  { id: 'resources', title: 'منابع کلیدی', place: 'canvas-resources', text: 'نرم‌افزار، برند، فهرست متخصص‌ها، نمونه‌کارها، دادهٔ پروژه، زیرساخت نگهداری صوت، تیم فنی و پشتیبانی.' },
  { id: 'activities', title: 'فعالیت‌های کلیدی', place: 'canvas-activities', text: 'توسعهٔ پلتفرم، پذیرش و ارزیابی متخصص، تطبیق درخواست و مهارت، مدیریت اشتراک، کنترل کیفیت و پشتیبانی مشتری.' },
  { id: 'partners', title: 'شرکای کلیدی', place: 'canvas-partners', text: 'متخصصان موسیقی، ارائه‌دهندهٔ میزبانی و فضای ذخیره‌سازی، ارائه‌دهندهٔ پرداخت در نسخهٔ آینده، انجمن‌های موسیقی و همکاران بازاریابی.' },
  { id: 'costs', title: 'ساختار هزینه', place: 'canvas-costs', text: 'توسعه، میزبانی، ذخیره و انتقال فایل صوتی، بازاریابی، پشتیبانی، امنیت، کنترل کیفیت و هزینهٔ احتمالی پردازش پرداخت.' },
]

const competitors = [
  { name: 'SoundBetter', url: 'https://www.soundbetter.com/', purpose: 'بازارگاه استخدام استعدادهای تولید موسیقی', discovery: 'پروفایل‌ها و دسته‌های متخصص دارد', feedback: 'خدمت استخدام متخصص؛ نقد متمرکز محور اصلی صفحه نیست', profile: 'بله، پروفایل و نمونه‌های متخصص', management: 'روند پروژه/وضعیت در معرفی صفحه دیده می‌شود', payment: 'سفارش خدمات؛ جزئیات بسته به خدمت', strength: 'تنوع خدمات و کشف متخصص', limit: 'تطبیق با قالب نقد تخصصی TrackReview نیازمند بررسی بیشتر است', source: 'طبق معرفی رسمی در soundbetter.com' },
  { name: 'SongChecks', url: 'https://www.songchecks.com/', purpose: 'بازخورد تخصصی روی آهنگ و میکس', discovery: 'انتخاب از مجموعهٔ متخصص‌های معرفی‌شده', feedback: 'بازخورد نوشته‌شده و آموزشی، خدمت اصلی معرفی‌شده', profile: 'صفحه نمونه و معرفی متخصص‌ها', management: 'گردش‌کار کامل پروژه در صفحهٔ عمومی روشن نیست', payment: 'پرداخت برای هر بازبینی طبق صفحهٔ رسمی', strength: 'تمرکز شفاف بر یادگیری از بازخورد', limit: 'جزئیات مدیریت نسخه و فضای پروژه نیازمند بررسی است', source: 'طبق معرفی رسمی در songchecks.com' },
  { name: 'Tracklounge', url: 'https://tracklounge.com/', purpose: 'بازارگاه بازخورد انسانی موسیقی', discovery: 'انتخاب بازبین بر اساس ژانر و پروفایل', feedback: 'بازخورد ساختاریافته با یادداشت زمان‌دار، طبق ادعای سایت', profile: 'بازبین‌های معرفی‌شده و تأییدشده، طبق سایت', management: 'آپلود و تحویل بازخورد در روند سرویس', payment: 'پرداخت برای بازخورد و سهم بازبین طبق توضیح رسمی', strength: 'تخصص مستقیم در بازخورد و یادداشت زمان‌دار', limit: 'مدل اشتراک اعتباری TrackReview در این مقایسه، طرح پیشنهادی است', source: 'طبق معرفی رسمی در tracklounge.com' },
  { name: 'همکاری مستقل', url: null, purpose: 'هماهنگی مستقیم هنرمند با آشنا یا متخصص', discovery: 'معرفی فردی و شبکهٔ شخصی', feedback: 'بسته به فرد و توافق', profile: 'ممکن است پراکنده یا خارج از یک سامانه باشد', management: 'اغلب نیازمند ابزارهای جداگانه؛ فرض طراحی', payment: 'توافق مستقیم و متغیر', strength: 'رابطهٔ مستقیم و انعطاف در هماهنگی', limit: 'ساختار و کیفیت یکسان تضمین‌شده نیست؛ فرضی که باید بررسی شود', source: 'جایگزین سنتی؛ توصیف تحلیلی/نیازمند اعتبارسنجی' },
]

export default function BusinessModelSections() {
  const [subscribers, setSubscribers] = useState(100)
  const [price, setPrice] = useState(200000)
  const [expertShare, setExpertShare] = useState(60)
  const [canvasOpen, setCanvasOpen] = useState('value')
  const gross = Math.max(0, subscribers) * Math.max(0, price)
  const allocation = gross * Math.min(100, Math.max(0, expertShare)) / 100

  return <>
    <section className="business-section section-wrap phase2-value-section">
      <div className="business-section-title"><div className="eyebrow">Phase 2 / ارزش و واسطه</div><h2>یک خدمت، دو گروه با ارزش متفاوت.</h2><p>این‌ها صورت‌بندی ارزش پیشنهادی‌اند و هنوز با پژوهش کاربری اعتبارسنجی نشده‌اند.</p></div>
      <div className="dual-value-grid"><article><span className="audience-label">سمت تقاضا · هنرمند و تهیه‌کننده</span><h3>بازخورد مشخص برای تصمیم بعدی</h3><p>پیداکردن متخصص مرتبط، پاسخ‌های کمتر پراکنده، نگهداری نسخه‌ها و گفت‌وگو کنار پروژه و دریافت پیشنهاد فنی یا خلاقانهٔ قابل‌آزمایش.</p><strong>TrackReview کمک می‌کند متخصص مناسب را پیدا کنی و بازخورد جزئی و اجرایی را در یک گردش‌کار پروژه بگیری.</strong></article><article><span className="audience-label">سمت عرضه · متخصص موسیقی</span><h3>نمایش تخصص و سامان‌دهی کار</h3><p>پروفایل و نمونه‌کار قابل‌ارائه، درخواست‌های نزدیک به مهارت، ارتباط متمرکز در پروژه و سابقهٔ کاری و اعتبار حرفه‌ای.</p><strong>TrackReview فضایی می‌دهد تا متخصص خودش را معرفی کند، درخواست مرتبط بگیرد و پروژه‌های بازخورد را منظم پیش ببرد.</strong></article></div>
      <div className="value-equation"><div><span>ارزش کاربردی (Use Value)</span><p>کشف متخصص، تحلیل ترک، پیشنهاد عملی، مدیریت پروژه و نسخه‌ها؛ برای متخصص هم جذب مشتری و سامان‌دهی کار.</p></div><b aria-hidden="true">+</b><div><span>ارزش مبادله‌ای (Exchange Value)</span><p>پرداخت پیشنهادی به شکل اشتراک ماهانه با اعتبار محدود. تناسب اشتراک به دفعات نیاز فرد وابسته است.</p></div></div>
      <div className="net-value-formula"><strong>ارزش خالص مشتری = منفعت دریافتی − هزینهٔ اشتراک</strong><small>قیمت و آمادگی پرداخت هنوز با کاربران سنجیده نشده‌اند.</small></div>
    </section>

    <section className="intermediary-section"><div className="section-wrap"><div className="business-section-title"><div className="eyebrow">نقش واسطهٔ دیجیتال</div><h2>پلتفرم باید اصطکاک را کم کند و ارزش واقعی بسازد.</h2><p>بازارگاه زمانی واسطهٔ ارزش‌آفرین است که کار فراتر از معرفی دو طرف انجام دهد.</p></div><div className="intermediary-grid"><article><b>۰۱</b><h3>کاهش تعاملات</h3><p>کشف، مقایسه و فرستادن درخواست در یک مسیر متمرکز انجام می‌شود.</p></article><article><b>۰۲</b><h3>مقیاس‌پذیری</h3><p>انتخاب بیشتر برای هنرمند و فرصت کاری بیشتر برای متخصص می‌تواند هم‌افزایی ایجاد کند؛ این اثر فرضی است.</p></article><article><b>۰۳</b><h3>تخصص</h3><p>فیلتر مهارت، سبک و نوع خدمت احتمال تطبیق مرتبط‌تر را بالا می‌برد.</p></article><article><b>۰۴</b><h3>کاهش ریسک</h3><p>پروفایل، نمونه‌کار، نظر پروژه‌ای، تاریخچه و وضعیت روشن می‌تواند ابهام را کم کند.</p></article></div><div className="intermediary-note"><div><h3>ارزش‌آفرین یا دلال غیرمولد؟</h3><p>TrackReview زمانی ارزش‌آفرین است که مدیریت پروژه، اعتماد و اعتبار، تطبیق تخصصی، نظم فایل و نسخه، سابقهٔ فیدبک، پشتیبانی و رسیدگی به اختلاف را فراهم کند؛ صرف دریافت کمیسیون بدون این خدمات کافی نیست.</p></div><div><h3>کاهش دورزدنِ ناسالم</h3><p>فضای خصوصی پروژه، سابقهٔ همکاری، مدیریت بازبینی، امکانات اشتراکی، پشتیبانی و سازوکار حل اختلاف دلیل ادامهٔ استفاده می‌شوند. قفل مصنوعی یا حبس داده راهبرد اصلی نیست.</p></div></div></div></section>

    <section className="business-section section-wrap canvas-section">
      <div className="business-section-title"><div className="eyebrow">بوم مدل کسب‌وکار · ۹ جزء</div><h2>اجزای مدل را کنار هم بررسی کن.</h2><p>هر خانه را باز کن تا نقش آن در پیشنهاد اولیه دیده شود. بوم یک فرضیهٔ کاری است، نه مدل اثبات‌شده.</p></div>
      <div className="canvas-grid">{canvas.map((block) => <details className={`canvas-block ${block.place}`} key={block.id} open={canvasOpen === block.id} onToggle={(event) => { if (event.currentTarget.open) setCanvasOpen(block.id); else if (canvasOpen === block.id) setCanvasOpen(null) }}><summary><span>{block.title}</span><i aria-hidden="true">{canvasOpen === block.id ? '−' : '+'}</i></summary><p>{block.text}</p></details>)}</div>
    </section>

    <section className="business-section section-wrap revenue-section">
      <div className="business-section-title"><div className="eyebrow">معماری درآمد · پیشنهاد فرضی</div><h2>اعتبار محدود، برای خدمت انسانیِ زمان‌بر.</h2><p>پلن‌ها در محیط محصول فقط جریان را شبیه‌سازی می‌کنند؛ قیمت‌گذاری واقعی یا پژوهش بازار انجام نشده.</p></div>
      <div className="revenue-plan-summary">{subscriptionPlans.map((plan) => <article key={plan.id}><span>{plan.name}</span><strong>{plan.credits} اعتبار</strong><small>{plan.monthlyPrice ? `${formatToman(plan.monthlyPrice)} تومان در ماه · فرضی` : 'فقط مرور پروفایل‌ها'}</small></article>)}</div>
      <div className="calculator-card"><div><span className="eyebrow">ماشین‌حساب سناریویی</span><h3>درآمد ناخالص را با چند فرض ببین.</h3><p>هزینه‌های عملیات، مالیات، بازپرداخت یا تفاوت مصرف اعتبار در این محاسبه نیست.</p><div className="calculator-inputs"><label>تعداد اشتراک فعال<input type="number" min="0" value={subscribers} onChange={(event) => setSubscribers(Number(event.target.value))} /></label><label>قیمت ماهانهٔ فرضی (تومان)<input type="number" min="0" step="10000" value={price} onChange={(event) => setPrice(Number(event.target.value))} /></label><label>سهم فرضی متخصص‌ها (%)<input type="number" min="0" max="100" value={expertShare} onChange={(event) => setExpertShare(Number(event.target.value))} /></label></div></div><div className="calculator-results"><span>درآمد ناخالص ماهانه<strong>{formatToman(gross)} تومان</strong></span><span>تخصیص فرضی به متخصص‌ها<strong>{formatToman(allocation)} تومان</strong></span><span>مانده پیش از هزینه‌های عملیاتی<strong>{formatToman(gross - allocation)} تومان</strong></span><small>مثال آغازین: ۱۰۰ × ۲۰۰٬۰۰۰ تومان، با سهم ۶۰٪. همهٔ اعداد صرفاً فرضی‌اند.</small></div></div>
    </section>

    <section className="business-section section-wrap competitors-section">
      <div className="business-section-title"><div className="eyebrow">جایگزین‌ها و رقیب‌های بالقوه</div><h2>تفاوت را با احتیاط و شفافیت بسنج.</h2><p>ردیف‌های سرویس‌های موجود بر اساس معرفی خود وب‌سایت رسمی‌اند؛ این جدول ممیزی کامل محصول، قیمت یا سیاست‌ها نیست.</p></div>
      <div className="competitor-table-wrap"><table className="competitor-table"><thead><tr><th>گزینه</th><th>هدف اصلی</th><th>کشف متخصص</th><th>تخصص بازخورد</th><th>پروفایل و نمونه‌کار</th><th>مدیریت پروژه</th><th>مدل پرداخت</th><th>نقطهٔ قوت / محدودیت احتمالی</th></tr></thead><tbody>{competitors.map((item) => <tr key={item.name}><th>{item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.name} ↗</a> : item.name}<small>{item.source}</small></th><td>{item.purpose}</td><td>{item.discovery}</td><td>{item.feedback}</td><td>{item.profile}</td><td>{item.management}</td><td>{item.payment}</td><td><strong>{item.strength}</strong><small>{item.limit}</small></td></tr>)}</tbody></table></div>
      <div className="trackreview-difference"><strong>تمایز پیشنهادی TrackReview</strong><span>فیدبک فنی و قابل‌اقدام</span><span>فضای پروژه و نسخه‌ها</span><span>اشتراک ماهانه با اعتبار محدود</span><span>تجربهٔ جدا برای هنرمند و متخصص</span><small>این‌ها هدف طراحی Phase 2 هستند؛ بخشی از امکانات در این نسخه هنوز شبیه‌سازی شده‌اند.</small></div>
    </section>
  </>
}
