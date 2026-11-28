import { useState } from 'react'
import { categories } from '../data/reviewers.js'

const stateLabels = {
  pending: 'در انتظار متخصص', accepted: 'پذیرفته‌شده', in_progress: 'در حال بررسی',
  waiting_customer: 'منتظر هنرمند', delivered: 'فیدبک تحویل‌شده',
  revision_requested: 'بازبینی درخواست‌شده', completed: 'تکمیل‌شده', cancelled: 'لغوشده',
}

export default function ProjectWorkspace({ project, currentUser, users, reviewer, onMessage, onDeliver, onRate, onRevision, onStatus }) {
  const [message, setMessage] = useState('')
  const [feedback, setFeedback] = useState('')
  const [revision, setRevision] = useState('')
  const customer = users.find((user) => user.id === project.customerId)
  const expert = users.find((user) => user.id === project.expertUserId)
  const isExpert = currentUser.role === 'expert'
  const member = currentUser.id === project.customerId || currentUser.id === project.expertUserId

  return <article className="workspace-card">
    <header className="workspace-header"><div><span className={`project-status status-${project.status}`}>{stateLabels[project.status] ?? 'نامشخص'}</span><h3>{project.track}</h3><p>{project.artist} · متخصص: {expert?.name ?? reviewer?.name ?? 'در حال انتخاب'}</p></div><span className="workspace-category">{project.genre} · {categories.find((item) => item.id === project.category)?.label ?? project.category}</span></header>
    {project.legacyNoCredit && <div className="legacy-project-note">این پروژه از نسخهٔ قبلی باقی مانده؛ پیش از مدل اعتبار ثبت شده و هیچ اعتباری از آن کسر نشده است.</div>}
    <div className="workspace-grid"><section><h4>شرح پروژه</h4><p>{project.details}</p>
      {project.audioName && <div className="saved-audio"><strong>مرجع فایل: {project.audioName}</strong><small>{project.audioType} · {((project.audioSize ?? 0) / 1024 / 1024).toFixed(1)} مگابایت · فایل ذخیره یا آپلود نشده است.</small></div>}
      {project.versions?.length > 0 && <div className="version-history"><strong>نسخه‌ها</strong>{project.versions.map((version, index) => <span key={version.id}>نسخهٔ {project.versions.length - index}: {version.name}</span>)}</div>}
      {project.deliverables?.length > 0 && <div className="deliverable-box"><h4>فیدبک متخصص</h4>{project.deliverables.map((item) => <div key={item.id}><p>{item.text}</p><small>{new Date(item.createdAt).toLocaleDateString('fa-IR')}</small></div>)}</div>}
      {project.revisions?.length > 0 && <div className="revision-box"><h4>درخواست‌های بازبینی</h4>{project.revisions.map((item) => <p key={item.id}>{item.text}</p>)}</div>}

      {isExpert && project.status === 'pending' && <div className="workspace-actions"><button className="button button-primary" onClick={() => onStatus(project.id, 'accepted', 'متخصص درخواست را پذیرفت')}>پذیرش درخواست</button><button className="text-button" onClick={() => onStatus(project.id, 'cancelled', 'متخصص درخواست را نپذیرفت')}>عدم پذیرش</button></div>}
      {isExpert && ['accepted', 'waiting_customer'].includes(project.status) && <button className="button button-primary" onClick={() => onStatus(project.id, 'in_progress', 'متخصص بررسی ترک را آغاز کرد')}>شروع / ادامهٔ بررسی</button>}
      {isExpert && project.status === 'revision_requested' && <button className="button button-primary" onClick={() => onStatus(project.id, 'in_progress', 'متخصص بازبینی را آغاز کرد')}>شروع بازبینی</button>}
      {isExpert && project.status === 'in_progress' && <form className="message-form" onSubmit={(event) => { event.preventDefault(); onDeliver(project.id, feedback); setFeedback('') }}><label className="field"><span>فیدبک فنی (حداقل ۲۰ نویسه)</span><textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} minLength="20" required rows="4" placeholder="برای نمونه: در کورس، وکال زیر سازها پنهان می‌شود؛ فضای همراهی را در همان عبارت بررسی کن." /></label><button className="button button-primary">تحویل فیدبک</button></form>}
      {!isExpert && ['delivered', 'waiting_customer'].includes(project.status) && <div className="customer-delivery-actions">{project.status === 'delivered' && <label className="field rate-field"><span>امتیاز کیفیت فیدبک</span><select value="" onChange={(event) => onRate(project.id, Number(event.target.value))}><option value="" disabled>انتخاب امتیاز ۱ تا ۵؛ ثبت آن پروژه را کامل می‌کند</option>{[1, 2, 3, 4, 5].map((score) => <option key={score} value={score}>{score} از ۵</option>)}</select></label>}<form className="message-form" onSubmit={(event) => { event.preventDefault(); onRevision(project.id, revision); setRevision('') }}><label className="field"><span>درخواست بازبینی یا توضیح بیشتر</span><textarea value={revision} onChange={(event) => setRevision(event.target.value)} minLength="5" required rows="2" placeholder="مشخص کن کدام بخش فیدبک نیاز به توضیح دارد." /></label><button className="button button-quiet">ارسال درخواست بازبینی</button></form>{project.status === 'delivered' && <button className="text-button" onClick={() => onStatus(project.id, 'waiting_customer', 'هنرمند برای روشن‌شدن جزئیات پیام گذاشت')}>ثبت سؤال برای متخصص</button>}<button className="text-button" onClick={() => onStatus(project.id, 'completed', 'هنرمند پروژه را تکمیل کرد')}>تأیید و بستن پروژه</button></div>}
      {project.status === 'waiting_customer' && !isExpert && <button className="button button-primary" onClick={() => onStatus(project.id, 'completed', 'هنرمند پروژه را تکمیل کرد')}>تأیید و بستن پروژه</button>}

      <section className="project-chat"><h4>گفت‌وگوی همین پروژه <small>محلی و غیرزنده</small></h4>{project.messages?.map((item) => <p className="project-message" key={item.id}><strong>{item.userName}:</strong> {item.text}</p>)}{member && !['completed', 'cancelled'].includes(project.status) && <form className="inline-form" onSubmit={(event) => { event.preventDefault(); onMessage(project.id, message); setMessage('') }}><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="پیام مرتبط با همین پروژه" required minLength="2" /><button className="text-button">ارسال پیام</button></form>}{!project.messages?.length && <p className="empty-inline">هنوز پیامی در این پروژه ثبت نشده؛ برای هماهنگی می‌توانی پیام بفرستی.</p>}</section>
    </section><aside><h4>افراد پروژه</h4><p>هنرمند: {customer?.name ?? project.artist}</p><p>متخصص: {expert?.name ?? reviewer?.name ?? 'تخصیص نیافته'}</p><h4>تاریخچهٔ پروژه</h4>{project.activity?.length ? <ol className="activity-list">{project.activity.map((item) => <li key={item.id}>{item.text}</li>)}</ol> : <p className="empty-inline">رویدادی ثبت نشده است.</p>}</aside></div>
  </article>
}
