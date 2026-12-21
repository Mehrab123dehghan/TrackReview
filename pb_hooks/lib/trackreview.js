const SUBSCRIPTIONS = 'subscriptions'
const CREDITS = 'credit_transactions'
const SERVICE_CATALOG = JSON.parse(toString($os.readFile(`${__hooks}/lib/service-catalog.json`)))
const SERVICE_NAMES = new Map(SERVICE_CATALOG.flatMap((service) => [service.id, service.label, ...(service.aliases || [])].map((name) => [String(name).trim().toLowerCase(), service.id])))
const PLANS = {
  artist_free: { role: 'artist', name: 'هنرمند رایگان', price: 0, credits: 0, rank: 0 },
  artist_starter: { role: 'artist', name: 'هنرمند شروع', price: 249000, credits: 1, rank: 1 },
  artist_pro: { role: 'artist', name: 'هنرمند حرفه‌ای', price: 499000, credits: 3, rank: 2 },
  artist_studio: { role: 'artist', name: 'هنرمند استودیو', price: 899000, credits: 6, rank: 3 },
  expert_free: { role: 'expert', name: 'متخصص رایگان', price: 0, credits: 0, rank: 0 },
  expert_pro: { role: 'expert', name: 'متخصص حرفه‌ای', price: 199000, credits: 0, rank: 1 },
  expert_studio: { role: 'expert', name: 'متخصص استودیو', price: 399000, credits: 0, rank: 2 },
}

function jsonError(event, status, message) {
  return event.json(status, { message })
}

function hasRole(record, role) {
  return record && record.getStringSlice('available_roles').includes(role)
}

function newRecord(app, collection, values) {
  const record = new Record(app.findCollectionByNameOrId(collection))
  record.load(values)
  app.save(record)
  return record
}

function createNotification(app, recipient, actor, project, type, title, description) {
  if (!recipient) return
  newRecord(app, 'notifications', { recipient, actor: actor || '', project: project || '', type, title, description: description || '', is_read: false })
}

function createEvent(app, project, actor, eventType, details) {
  newRecord(app, 'project_events', { project, actor: actor || '', event_type: eventType, details: details || {} })
}

function getActiveSubscription(app, artistId, role) {
  return app.findFirstRecordByFilter('subscriptions', 'artist = {:artist} && role = {:role} && status = "active" && expires_at > {:now}', { artist: artistId, role, now: new Date().toISOString() })
}

function ensureFreePlan(app, user, role) {
  let current = null
  try { current = getActiveSubscription(app, user.id, role) } catch { /* a new account has no subscription yet */ }
  if (current) return current
  const now = new Date()
  const previousSubscriptions = app.findRecordsByFilter(SUBSCRIPTIONS, 'artist = {:artist} && role = {:role} && status = "active"', '-created', 100, 0, { artist: user.id, role })
  for (const previous of previousSubscriptions) {
    previous.set('status', 'expired')
    app.save(previous)
  }
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
  const planId = `${role}_free`
  const plan = PLANS[planId]
  const subscription = newRecord(app, SUBSCRIPTIONS, {
    artist: user.id, role, plan_id: planId, plan_name: plan.name, status: 'active',
    credits_total: 0, credits_remaining: 0, monthly_project_credits: 0, price_toman: 0,
    started_at: now.toISOString(), expires_at: expires.toISOString(), is_demo: true,
  })
  newRecord(app, CREDITS, {
    artist: user.id, project: '', subscription: subscription.id, role, plan_id: planId, amount_toman: 0,
    type: 'allocation', amount: 0, description: 'فعال‌سازی پلن رایگان',
    idempotency_key: `free:${role}:${user.id}:${now.getTime()}`, is_demo: true,
  })
  return subscription
}

function applyCredit(app, artistId, projectId, amount, description, key, type) {
  try {
    const previous = app.findFirstRecordByData('credit_transactions', 'idempotency_key', key)
    return { previous, balance: null }
  } catch { /* first use of this key */ }

  const subscription = getActiveSubscription(app, artistId, 'artist')
  if (!subscription) throw new Error('برای ساخت پروژه پلن هنرمند و اعتبار پروژهٔ فعال لازم است.')
  const balance = subscription.getInt('credits_remaining')
  if (amount > balance) throw new Error('اعتبار پروژهٔ کافی نداری؛ پلن هنرمند را تمدید یا ارتقا بده.')
  subscription.set('credits_remaining', balance - amount)
  app.save(subscription)
  newRecord(app, 'credit_transactions', { artist: artistId, project: projectId || '', subscription: subscription.id, role: 'artist', plan_id: subscription.getString('plan_id'), amount_toman: 0, type, amount: -amount, description, idempotency_key: key, is_demo: true })
  return { balance: balance - amount }
}

function findProject(app, id) {
  try { return app.findRecordById('projects', id) } catch { return null }
}

function readJsonField(record, fieldName) {
  try {
    const raw = record.get(fieldName)
    if (Array.isArray(raw) || (raw && typeof raw === 'object')) return raw
    return JSON.parse(toString(raw))
  } catch { return {} }
}

function getServices(profile) {
  let services = []
  try { services = profile.getStringSlice('services') } catch { /* older profile schema */ }
  if (!services.length) {
    const rawServices = readJsonField(profile, 'services')
    if (Array.isArray(rawServices)) services = rawServices
  }
  if (services.length) return [...new Set(services.map(resolveServiceId).filter(Boolean))]
  const oldPriceMap = readJsonField(profile, 'service_prices')
  const oldNames = Object.keys(oldPriceMap).map(resolveServiceId).filter(Boolean)
  const legacySpecialties = profile.getStringSlice('specialties').map(resolveServiceId).filter(Boolean)
  return [...new Set(oldNames.length ? oldNames : legacySpecialties)]
}

function resolveServiceId(value) {
  return SERVICE_NAMES.get(String(value || '').trim().toLowerCase()) || ''
}

function normalizeServiceIds(values) {
  const items = Array.isArray(values) ? values : values ? [values] : []
  return [...new Set(items.map(resolveServiceId).filter(Boolean))]
}

function getProjectServices(project) {
  let stored = []
  try { stored = project.getStringSlice('service_types') } catch { /* project created before multi-service migration */ }
  if (!stored.length) stored = readJsonField(project, 'service_types')
  const values = Array.isArray(stored) && stored.length ? stored : [project.getString('service_type')]
  return normalizeServiceIds(values)
}

function missingServices(profile, project) {
  const available = new Set(getServices(profile))
  return getProjectServices(project).filter((serviceId) => !available.has(serviceId))
}

module.exports = { PROJECTS: 'projects', SUBSCRIPTIONS, CREDITS, PLANS, SERVICE_CATALOG, jsonError, hasRole, newRecord, createNotification, createEvent, getActiveSubscription, ensureFreePlan, applyCredit, findProject, readJsonField, getServices, resolveServiceId, normalizeServiceIds, getProjectServices, missingServices }
