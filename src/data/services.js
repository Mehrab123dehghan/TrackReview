import catalog from '../../pb_hooks/lib/service-catalog.json'

export const services = catalog
export const serviceCategories = [...new Set(services.map((service) => service.category))]
export const serviceById = Object.fromEntries(services.map((service) => [service.id, service]))
const serviceByName = new Map(services.flatMap((service) => [service.id, service.label, ...service.aliases].map((name) => [name.toLocaleLowerCase(), service])))

export function resolveService(value) {
  if (!value) return null
  return serviceByName.get(String(value).trim().toLocaleLowerCase()) ?? null
}

export function toServiceIds(values = []) {
  return [...new Set((Array.isArray(values) ? values : []).map(resolveService).filter(Boolean).map((service) => service.id))]
}

export function serviceLabel(value) {
  return resolveService(value)?.label ?? String(value ?? '')
}

export function groupedServices() {
  return serviceCategories.map((category) => ({ category, items: services.filter((service) => service.category === category) }))
}
