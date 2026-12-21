import { groupedServices, serviceById, toServiceIds } from '../data/services.js'
import UiIcon from './UiIcon.jsx'

export default function ServicePicker({ value = [], onChange, label = 'خدمت‌ها', hint = 'یک یا چند خدمت را انتخاب کن.', max = 5, name = 'services', disabled = false, allowedIds = null }) {
  const selected = toServiceIds(value)
  function toggle(id) {
    if (disabled) return
    const next = selected.includes(id) ? selected.filter((item) => item !== id) : selected.length < max ? [...selected, id] : selected
    onChange(next)
  }
  return <fieldset className="service-picker" disabled={disabled}>
    <legend>{label}</legend>
    <p>{hint} {selected.length}/{max} انتخاب</p>
    {selected.length > 0 && <div className="service-picker-selected" aria-label="خدمات انتخاب‌شده">{selected.map((id) => <button key={id} type="button" className="service-chip is-selected" onClick={() => toggle(id)} aria-label={`حذف ${serviceById[id].label}`}><span>{serviceById[id].label}</span><span aria-hidden="true">×</span></button>)}</div>}
    <div className="service-picker-groups">{groupedServices().map(({ category, items }) => <section key={category} className="service-picker-group"><h4>{category}</h4><div>{items.filter((service) => !allowedIds || allowedIds.includes(service.id)).map((service) => {
      const checked = selected.includes(service.id)
      return <label key={service.id} className={`service-choice${checked ? ' is-selected' : ''}${!checked && selected.length >= max ? ' is-disabled' : ''}`}>
        <input type="checkbox" name={name} value={service.id} checked={checked} disabled={!checked && selected.length >= max} onChange={() => toggle(service.id)} />
        <span className="service-choice-icon"><UiIcon name={category === 'وکال' ? 'message' : category === 'بررسی و بازخورد' ? 'chart' : 'settings'} size={16} /></span>
        <span>{service.label}</span>
      </label>
    })}</div></section>)}</div>
  </fieldset>
}
