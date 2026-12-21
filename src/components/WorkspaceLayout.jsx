import UiIcon from './UiIcon.jsx'

const navItems = {
  artist: [
    ['dashboard', 'نمای کلی', 'dashboard'], ['experts', 'پیداکردن متخصص', 'search'], ['projects', 'پروژه‌های من', 'folder'],
    ['subscription', 'اشتراک و اعتبار', 'card'], ['settings', 'تنظیمات حساب', 'settings'],
  ],
  expert: [
    ['dashboard', 'نمای کلی', 'dashboard'], ['requests', 'درخواست‌های تازه', 'inbox'], ['projects', 'پروژه‌های من', 'folder'],
    ['profile', 'پروفایل و نمونه‌کار', 'user'], ['subscription', 'پلن متخصص', 'card'], ['earnings', 'درآمد نمایشی', 'chart'], ['settings', 'تنظیمات حساب', 'settings'],
  ],
}

export default function WorkspaceLayout({ workspace, section, user, roles, onLogout, onActivateRole, children }) {
  const title = workspace === 'artist' ? 'پنل هنرمند' : 'پنل متخصص'
  const other = workspace === 'artist' ? 'expert' : 'artist'
  const otherLabel = other === 'artist' ? 'هنرمند' : 'متخصص'
  const hasOther = roles.includes(other)
  return <div className={`workspace-layout section-wrap role-${workspace}`}>
    <aside className="workspace-sidebar">
      <a href="#/" className="workspace-brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span> ترک‌ریویو</a>
      <div className="workspace-account"><span className="account-avatar">{user.display_name.slice(0, 1)}</span><span><strong>{user.display_name}</strong><small>حساب TrackReview</small></span></div>
      <div className="workspace-current"><span>فضای فعال</span><strong><UiIcon name={workspace === 'artist' ? 'folder' : 'chart'} />{title}</strong><small>{workspace === 'artist' ? 'ساخت اثر و پیگیری بازخورد' : 'ارائهٔ خدمات و مدیریت درخواست‌ها'}</small></div>
      <nav className="workspace-nav" aria-label={`ناوبری ${title}`}>{navItems[workspace].map(([id, label, icon]) => <a key={`${workspace}-${id}`} className={section === id ? 'active' : ''} aria-current={section === id ? 'page' : undefined} href={`#/${workspace}/${id}`}><span><UiIcon name={icon} />{label}</span>{section === id && <span className="nav-current-mark" aria-hidden="true">●</span>}</a>)}</nav>
      <div className="workspace-switch"><span>تغییر فضای کاری</span>{hasOther ? <a className="button button-quiet" href={`#/${other}/dashboard`}><UiIcon name="swap" />رفتن به پنل {otherLabel}</a> : <button type="button" className="button button-quiet" onClick={() => onActivateRole(other)}><UiIcon name="swap" />فعال‌کردن نقش {otherLabel}</button>}</div>
      <button className="workspace-logout" type="button" onClick={onLogout}><UiIcon name="logout" />خروج از حساب</button>
      <small className="workspace-security-note">حساب از PocketBase تأیید می‌شود؛ اطلاعات و پرداخت‌های مالیِ دمو واقعی نیستند.</small>
    </aside>
    <main className="workspace-content">{children}</main>
  </div>
}
