import { subscriptionPlans } from '../data/subscriptionPlans.js'
import { reviewers } from '../data/reviewers.js'

const DB_KEY = 'trackreview.demo.database.v2'
const LEGACY_REQUESTS_KEY = 'trackreview.demo.requests.v1'

const demoUsers = [
  { id: 'artist-demo', name: 'آوا نادری', role: 'customer', roles: ['customer'], email: 'artist@demo.test' },
  { id: 'expert-nava', name: 'نوا فرهمند', role: 'expert', roles: ['expert'], email: 'nava@demo.test', reviewerId: 'nava' },
  { id: 'expert-armin', name: 'آرمین راد', role: 'expert', roles: ['expert'], email: 'armin@demo.test', reviewerId: 'armin' },
  { id: 'expert-tara', name: 'تارا کیانی', role: 'expert', roles: ['expert'], email: 'tara@demo.test', reviewerId: 'tara' },
  { id: 'expert-sam', name: 'سام نیک‌پی', role: 'expert', roles: ['expert'], email: 'sam@demo.test', reviewerId: 'sam' },
]

const initialDatabase = {
  users: demoUsers,
  projects: [],
  transactions: [],
  subscriptions: [],
  notifications: [],
}

function normalizeDatabase(data = {}) {
  const transactions = data.transactions ?? []
  const projects = (data.projects ?? data.requests ?? []).map((project) => ({
    ...project,
    legacyNoCredit: project.legacyNoCredit ?? !transactions.some((transaction) => transaction.type === 'review_request' && transaction.projectId === project.id),
  }))
  return {
    ...initialDatabase,
    ...data,
    users: [...demoUsers.map((seed) => ({ ...seed, ...data.users?.find((user) => user.id === seed.id) })), ...(data.users ?? []).filter((user) => !demoUsers.some((seed) => seed.id === user.id))],
    projects,
    transactions,
    subscriptions: data.subscriptions ?? [],
    notifications: data.notifications ?? [],
  }
}

export function getDatabase() {
  try {
    const saved = window.localStorage.getItem(DB_KEY)
    if (saved) return normalizeDatabase(JSON.parse(saved))
    const legacy = JSON.parse(window.localStorage.getItem(LEGACY_REQUESTS_KEY) || '[]')
    const projects = Array.isArray(legacy) ? legacy.map((request) => ({
      ...request,
      status: request.status ?? 'pending',
      customerId: request.customerId ?? 'artist-demo',
      expertUserId: request.expertUserId ?? (request.reviewerId ? `expert-${request.reviewerId}` : null),
      messages: request.messages ?? [],
      deliverables: request.deliverables ?? [],
      activity: request.activity ?? [],
    })) : []
    return normalizeDatabase({ projects })
  } catch {
    return normalizeDatabase()
  }
}

export function saveDatabase(database) {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(normalizeDatabase(database)))
    return true
  } catch {
    return false
  }
}

export function getCreditBalance(database, userId) {
  return (database.transactions ?? [])
    .filter((transaction) => transaction.userId === userId)
    .reduce((balance, transaction) => balance + transaction.amount, 0)
}

export function getActiveSubscription(database, userId) {
  return (database.subscriptions ?? []).find((subscription) => subscription.userId === userId && subscription.status === 'active') ?? null
}

function userHasRole(user, role) {
  return (user?.roles ?? [user?.role]).includes(role)
}

export function updateDemoProfile(userId, values) {
  const db = getDatabase()
  const user = db.users.find((item) => item.id === userId)
  const name = values.name?.trim() ?? ''
  const email = values.email?.trim().toLowerCase() ?? ''
  if (!user || name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'نام باید دست‌کم ۲ نویسه باشد و ایمیل هم شکل معتبر داشته باشد.' }
  if (db.users.some((item) => item.id !== userId && item.email.toLowerCase() === email)) return { error: 'این ایمیل در حساب‌های نمایشی دیگر استفاده شده است.' }
  user.name = name
  user.email = email
  return saveDatabase(db) ? { user } : { error: 'تغییر پروفایل ذخیره نشد.' }
}

export function activateSubscription(userId, planId, checkoutId) {
  const db = getDatabase()
  const user = db.users.find((item) => item.id === userId && userHasRole(item, 'customer'))
  const plan = subscriptionPlans.find((item) => item.id === planId && item.credits > 0)
  if (!user || !plan || !checkoutId) return { error: 'حساب هنرمند یا طرح انتخابی معتبر نیست.' }
  const existing = db.transactions.find((transaction) => transaction.id === `purchase-${checkoutId}`)
  if (existing) return { subscription: getActiveSubscription(db, userId), alreadyProcessed: true }
  const active = getActiveSubscription(db, userId)
  if (active) return { subscription: active, balance: getCreditBalance(db, userId), alreadyActive: true }

  const now = new Date().toISOString()
  const subscription = { id: `subscription-${checkoutId}`, userId, planId, status: 'active', startedAt: now, demo: true }
  db.subscriptions = [...db.subscriptions.filter((item) => item.userId !== userId || item.status !== 'active'), subscription]
  db.transactions.unshift({
    id: `purchase-${checkoutId}`,
    userId,
    type: 'simulated_subscription_credit',
    planId,
    amount: plan.credits,
    tomanAmount: plan.monthlyPrice,
    createdAt: now,
    note: 'فعال‌سازی آزمایشی؛ هیچ مبلغ واقعی دریافت نشده است.',
  })
  return saveDatabase(db) ? { subscription, balance: getCreditBalance(db, userId) } : { error: 'اشتراک در این مرورگر ذخیره نشد.' }
}

export function createProject(project) {
  const db = getDatabase()
  if (!project?.id) return { error: 'شناسهٔ درخواست معتبر نیست.' }
  const duplicate = db.projects.find((item) => item.id === project.id)
  if (duplicate) {
    if (duplicate.customerId !== project.customerId) return { error: 'درخواست با این شناسه برای این حساب در دسترس نیست.' }
    return { project: duplicate, alreadyProcessed: true }
  }
  const customer = db.users.find((item) => item.id === project.customerId && userHasRole(item, 'customer'))
  const expert = db.users.find((item) => item.id === project.expertUserId && userHasRole(item, 'expert'))
  const reviewer = reviewers.find((item) => item.id === project.reviewerId)
  const supportedAudio = /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(project.audioName ?? '')
  const validDetails = typeof project.details === 'string' && project.details.trim().length >= 20
  if (!customer || !expert || !reviewer || project.expertUserId !== `expert-${reviewer.id}`) return { error: 'هنرمند، متخصص یا پیوند متخصص معتبر نیست.' }
  if (!reviewer.available) return { error: 'این متخصص فعلاً درخواست تازه نمی‌پذیرد؛ متخصص دیگری انتخاب کن.' }
  if (!reviewer.categories.includes(project.category)) return { error: 'این متخصص دستهٔ بازخورد انتخاب‌شده را ارائه نمی‌کند.' }
  if (typeof project.track !== 'string' || project.track.trim().length < 2 || !project.genre || !validDetails || !supportedAudio || !Number.isFinite(project.audioSize) || project.audioSize <= 0 || project.audioSize > 8 * 1024 * 1024) return { error: 'اطلاعات پروژه یا مرجع فایل صوتی معتبر نیست.' }
  const cost = reviewer.credits
  const balance = getCreditBalance(db, customer.id)
  if (balance < cost) return { error: `اعتبار کافی نیست؛ این درخواست ${cost} اعتبار و ماندهٔ شما ${balance} اعتبار است. ابتدا یک طرح آزمایشی فعال کن.` }

  const now = new Date().toISOString()
  const saved = {
    ...project,
    status: 'pending',
    legacyNoCredit: false,
    creditTransactionId: `request-${project.id}`,
    messages: [],
    deliverables: [],
    revisions: [],
    versions: project.audioName ? [{ id: `version-${project.id}`, name: project.audioName, createdAt: now, demoReference: true }] : [],
    activity: [{ id: `activity-${project.id}`, text: 'درخواست پروژه ثبت شد و اعتبار آن کسر شد', createdAt: now }],
  }
  db.projects.unshift(saved)
  db.transactions.unshift({ id: `request-${project.id}`, userId: customer.id, projectId: project.id, type: 'review_request', amount: -cost, createdAt: now, note: 'کسر اعتبار برای یک درخواست بازخورد' })
  return saveDatabase(db) ? { project: saved, balance: balance - cost } : { error: 'پروژه ذخیره نشد؛ اعتبار هم تغییری نکرد.' }
}

const allowedTransitions = {
  pending: ['accepted', 'cancelled'],
  accepted: ['in_progress', 'cancelled'],
  in_progress: ['waiting_customer', 'delivered', 'cancelled'],
  waiting_customer: ['in_progress', 'revision_requested', 'completed'],
  delivered: ['waiting_customer', 'revision_requested', 'completed'],
  revision_requested: ['in_progress', 'cancelled'],
  completed: [],
  cancelled: [],
}

export function updateProject(projectId, update, activityText, actorId, actorRole) {
  const db = getDatabase()
  const project = db.projects.find((item) => item.id === projectId)
  if (!project) return { error: 'پروژه پیدا نشد.' }
  const actor = db.users.find((item) => item.id === actorId)
  const effectiveRole = actorRole ?? (project.expertUserId === actorId ? 'expert' : 'customer')
  const allowedActor = effectiveRole === 'expert'
    ? project.expertUserId === actorId && userHasRole(actor, 'expert')
    : project.customerId === actorId && userHasRole(actor, 'customer')
  if (!allowedActor) return { error: 'این حساب در دمو به این پروژه دسترسی ندارد.' }
  const nextStatus = update.status
  if (nextStatus && !allowedTransitions[project.status]?.includes(nextStatus)) return { error: 'این تغییر وضعیت در مسیر پروژه مجاز نیست.' }
  const expertTransitions = ['accepted', 'in_progress', 'cancelled']
  const customerTransitions = ['waiting_customer', 'revision_requested', 'completed']
  if (nextStatus && (effectiveRole === 'expert' ? !expertTransitions.includes(nextStatus) : !customerTransitions.includes(nextStatus))) return { error: 'نقش این حساب اجازهٔ این تغییر وضعیت را ندارد.' }
  Object.assign(project, update)
  if (activityText) project.activity = [{ id: `activity-${Date.now()}`, text: activityText, createdAt: new Date().toISOString() }, ...(project.activity ?? [])]
  return saveDatabase(db) ? { project } : { error: 'تغییرات ذخیره نشد.' }
}

export function addProjectMessage(projectId, userId, text) {
  const db = getDatabase()
  const project = db.projects.find((item) => item.id === projectId)
  const user = db.users.find((item) => item.id === userId)
  const isMember = project && [project.customerId, project.expertUserId].includes(userId)
  if (!project || !user || !isMember || text.trim().length < 2) return { error: 'پیام یا دسترسی به پروژه معتبر نیست.' }
  project.messages = [...(project.messages ?? []), { id: `message-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, userId, userName: user.name, text: text.trim(), createdAt: new Date().toISOString() }]
  project.activity = [{ id: `activity-${Date.now()}`, text: `پیام تازه از ${user.name}`, createdAt: new Date().toISOString() }, ...(project.activity ?? [])]
  return saveDatabase(db) ? { project } : { error: 'پیام ذخیره نشد.' }
}

export function addProjectDeliverable(projectId, userId, text) {
  const db = getDatabase()
  const project = db.projects.find((item) => item.id === projectId)
  if (!project || project.expertUserId !== userId || !['in_progress', 'revision_requested'].includes(project.status) || text.trim().length < 20) return { error: 'فقط متخصص همان پروژه می‌تواند هنگام بررسی، فیدبکِ دست‌کم ۲۰ نویسه‌ای تحویل دهد.' }
  project.deliverables = [...(project.deliverables ?? []), { id: `deliverable-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, expertId: userId, text: text.trim(), createdAt: new Date().toISOString() }]
  project.status = 'delivered'
  project.activity = [{ id: `activity-${Date.now()}`, text: 'فیدبک برای مشتری آماده شد', createdAt: new Date().toISOString() }, ...(project.activity ?? [])]
  return saveDatabase(db) ? { project } : { error: 'فیدبک ذخیره نشد.' }
}

export function requestRevision(projectId, customerId, text) {
  const db = getDatabase()
  const project = db.projects.find((item) => item.id === projectId && item.customerId === customerId)
  if (!project || !['delivered', 'waiting_customer'].includes(project.status) || text.trim().length < 5) return { error: 'برای درخواست بازبینی، پروژه باید تحویل شده باشد و توضیح حداقل ۵ نویسه باشد.' }
  project.revisions = [...(project.revisions ?? []), { id: `revision-${Date.now()}`, text: text.trim(), createdAt: new Date().toISOString() }]
  project.status = 'revision_requested'
  project.activity = [{ id: `activity-${Date.now()}`, text: 'مشتری درخواست بازبینی فرستاد', createdAt: new Date().toISOString() }, ...(project.activity ?? [])]
  return saveDatabase(db) ? { project } : { error: 'درخواست بازبینی ذخیره نشد.' }
}

export function rateProject(projectId, customerId, score) {
  const db = getDatabase()
  const project = db.projects.find((item) => item.id === projectId && item.customerId === customerId)
  if (!project || project.status !== 'delivered' || project.rating || !Number.isInteger(score) || score < 1 || score > 5) return { error: 'این پروژه اکنون آمادهٔ امتیازدهی نیست.' }
  project.rating = score
  project.status = 'completed'
  project.activity = [{ id: `activity-${Date.now()}`, text: `پروژه تکمیل و امتیاز ${score} از ۵ ثبت شد`, createdAt: new Date().toISOString() }, ...(project.activity ?? [])]
  return saveDatabase(db) ? { message: 'امتیاز ثبت شد؛ ممنون از بازخوردت.' } : { error: 'امتیاز ذخیره نشد.' }
}

export function saveRequest(request) {
  return createProject(request).project ? true : false
}
