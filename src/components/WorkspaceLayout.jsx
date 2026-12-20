const navItems = {
  artist: [
    ['dashboard', 'نمای کلی'], ['experts', 'پیداکردن متخصص'], ['projects', 'پروژه‌های من'],
    ['subscription', 'اشتراک و اعتبار'], ['settings', 'تنظیمات حساب'],
  ],
  expert: [
    ['dashboard', 'نمای کلی'], ['requests', 'درخواست‌های تازه'], ['projects', 'پروژه‌های من'],
    ['profile', 'پروفایل و نمونه‌کار'], ['subscription', 'پلن متخصص'], ['earnings', 'درآمد نمایشی'], ['settings', 'تنظیمات حساب'],
  ],
}

export default function WorkspaceLayout({ workspace, section, user, roles, onLogout, onActivateRole, children }) {
  const title = workspace === 'artist' ? 'پنل هنرمند' : 'پنل متخصص'
  const other = workspace === 'artist' ? 'expert' : 'artist'
  const otherLabel = other === 'artist' ? 'هنرمند' : 'متخصص'
  const hasOther = roles.includes(other)
  return <div className="workspace-layout section-wrap">
    <aside className="workspace-sidebar">
      <a href="#/" className="workspace-brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span> ترک‌ریویو</a>
      <div className="workspace-account"><span className="account-avatar">{user.display_name.slice(0, 1)}</span><span><strong>{user.display_name}</strong><small>{title} · PocketBase</small></span></div>
      <div className="workspace-current"><span>فضای فعال</span><strong>{title}</strong></div>
      <nav className="workspace-nav" aria-label={`ناوبری ${title}`}>{navItems[workspace].map(([id, label]) => <a key={id} className={section === id ? 'active' : ''} aria-current={section === id ? 'page' : undefined} href={`#/${workspace}/${id}`}><span>{label}</span>{section === id && <span className="nav-current-mark" aria-hidden="true">●</span>}</a>)}</nav>
      <div className="workspace-switch"><span>فضای کاری دیگر</span>{hasOther ? <a className="button button-quiet" href={`#/${other}/dashboard`}>رفتن به پنل {otherLabel}</a> : <button type="button" className="button button-quiet" onClick={() => onActivateRole(other)}>فعال‌کردن نقش {otherLabel}</button>}</div>
      <button className="workspace-logout" type="button" onClick={onLogout}>خروج از حساب</button>
      <small className="workspace-security-note">حساب از PocketBase تأیید می‌شود؛ اطلاعات و پرداخت‌های مالیِ دمو واقعی نیستند.</small>
    </aside>
    <main className="workspace-content">{children}</main>
  </div>
}
