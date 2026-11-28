export default function ReviewerCard({ reviewer, categoryLabel, selected, onSelect, rating = [] }) {
  const average = rating.length ? (rating.reduce((sum, score) => sum + score, 0) / rating.length).toFixed(1) : '—'
  return (
    <article className={`reviewer-card ${selected ? 'selected' : ''}`}>
      <div className="reviewer-topline">
        <div className={`reviewer-avatar ${reviewer.color}`}>{reviewer.initials}</div>
        <div className="reviewer-identity"><h3>{reviewer.name}</h3><span>{reviewer.role}</span></div>
        <span className={`availability ${reviewer.available ? 'available' : 'busy'}`}><i />{reviewer.available ? 'پذیرش درخواست' : 'فعلاً مشغول'}</span>
      </div>
      <div className="reviewer-facts"><span>{categoryLabel} · {reviewer.experience}</span><span>{reviewer.bio}</span><span>خدمت‌ها: {reviewer.services.join('، ')} · {reviewer.service}</span><span>سبک‌ها: {reviewer.genres.join('، ')}</span><span>نمونه‌کار دمو: {reviewer.portfolio.join('، ')}</span><span>زمان پیشنهادی: حدود {reviewer.deliveryDays} روز</span><span>امتیاز ثبت‌شده در این مرورگر: {average} {rating.length ? `از ${rating.length} نظر` : 'هنوز نظری ثبت نشده'}</span></div>
      <div className="sample-feedback"><span className="sample-label">نمونهٔ بازخورد</span><p>«{reviewer.sample}»</p></div>
      <div className="reviewer-bottom"><div><strong>{reviewer.credits}</strong><span> اعتبار دمو / هر بازبینی</span></div><button type="button" disabled={!reviewer.available} className={`select-reviewer ${selected ? 'chosen' : ''}`} onClick={() => onSelect(reviewer.id)}>{selected ? 'انتخاب شده ✓' : reviewer.available ? 'انتخاب متخصص' : 'در دسترس نیست'}</button></div>
    </article>
  )
}

