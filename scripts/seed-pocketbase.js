import PocketBase from 'pocketbase'

const baseUrl = process.env.VITE_POCKETBASE_URL || 'http://127.0.0.1:8090'
const adminEmail = process.env.PB_SUPERUSER_EMAIL
const adminPassword = process.env.PB_SUPERUSER_PASSWORD
const artistPassword = process.env.DEMO_ARTIST_PASSWORD
const expertPassword = process.env.DEMO_EXPERT_PASSWORD

if (!adminEmail || !adminPassword || !artistPassword || !expertPassword) {
  throw new Error('Set PB_SUPERUSER_EMAIL, PB_SUPERUSER_PASSWORD, DEMO_ARTIST_PASSWORD, and DEMO_EXPERT_PASSWORD in .env.local first.')
}

const pb = new PocketBase(baseUrl)
await pb.collection('_superusers').authWithPassword(adminEmail, adminPassword)

async function findByUsername(username) {
  try { return await pb.collection('trackreview_users').getFirstListItem(`username = "${username}"`) } catch (error) {
    if (error?.status === 404) return null
    throw error
  }
}

async function ensureUser({ username, password, name, role }) {
  let user = await findByUsername(username)
  if (!user) {
    user = await pb.collection('trackreview_users').create({
      username,
      email: `${username}@demo.trackreview.local`,
      emailVisibility: false,
      password,
      passwordConfirm: password,
      display_name: name,
      active_role: role,
      available_roles: [role],
      account_status: 'active',
    })
  }
  return user
}

async function ensureExpertProfile(user, details) {
  try { return await pb.collection('expert_profiles').getFirstListItem(`user = "${user.id}"`) } catch (error) {
    if (error?.status !== 404) throw error
  }
  return pb.collection('expert_profiles').create({
    user: user.id,
    display_name: details.name,
    professional_title: details.title,
    biography: details.bio,
    specialties: details.specialties,
    music_genres: details.genres,
    portfolio_items: details.portfolio,
    service_prices: details.prices,
    services: details.services,
    accepting_requests: details.accepting,
    profile_visibility: details.visibility,
    average_rating: 0,
    completed_projects: 0,
  })
}

async function ensureRecord(collection, field, value, create) {
  try { return await pb.collection(collection).getFirstListItem(`${field} = "${value}"`) } catch (error) {
    if (error?.status !== 404) throw error
  }
  return create()
}

async function ensureProjectEvent(projectId, eventType, actor, details) {
  try { return await pb.collection('project_events').getFirstListItem(`project = "${projectId}" && event_type = "${eventType}"`) } catch (error) {
    if (error?.status !== 404) throw error
  }
  return pb.collection('project_events').create({ project: projectId, actor, event_type: eventType, details })
}

async function ensureProjectNotification({ projectId, recipient, actor, type, title, description }) {
  try { return await pb.collection('notifications').getFirstListItem(`project = "${projectId}" && recipient = "${recipient}" && type = "${type}"`) } catch (error) {
    if (error?.status !== 404) throw error
  }
  return pb.collection('notifications').create({ project: projectId, recipient, actor, type, title, description, is_read: false })
}

const artist = await ensureUser({ username: 'honarmand', password: artistPassword, name: 'هنرمند نمونه', role: 'artist' })
const ava = await ensureUser({ username: 'ava', password: 'ava12345', name: 'آوا نادری', role: 'artist' })
await pb.collection('artist_profiles').getFirstListItem(`user = "${artist.id}"`).catch((error) => error?.status === 404
  ? pb.collection('artist_profiles').create({ user: artist.id, biography: 'حساب نمایشی برای آزمون گردش‌کار.', preferred_genres: ['پاپ'], social_links: {} })
  : Promise.reject(error))
await pb.collection('artist_profiles').getFirstListItem(`user = "${ava.id}"`).catch((error) => error?.status === 404
  ? pb.collection('artist_profiles').create({ user: ava.id, biography: 'حساب هنرمند دمو قدیمی.', preferred_genres: [], social_links: {} })
  : Promise.reject(error))

const experts = [
  { username: 'motekhases', password: expertPassword, name: 'نوا فرهمند', title: 'مهندس میکس و صدابرداری', bio: 'روی شفافیت میکس و رابطهٔ کیک و بیس تمرکز می‌کند. این پروفایل دادهٔ نمایشی است.', specialties: ['Mixing', 'Mastering'], services: ['میکس', 'مسترینگ'], genres: ['پاپ', 'آلترناتیو', 'الکترونیک'], portfolio: ['نمونهٔ تعادل کیک و بیس (دمو)', 'نمونهٔ میکس پاپ (دمو)'], prices: {}, accepting: true, visibility: 'public' },
  { username: 'armin', password: 'armin12345', name: 'آرمین راد', title: 'تولید و تنظیم', bio: 'بازبینی ساختار، انرژی بخش‌ها و انتخاب‌های تنظیم. پروفایل نمایشی است.', specialties: ['Arrangement', 'Mixing'], services: ['تنظیم', 'میکس'], genres: ['هیپ‌هاپ', 'الکترونیک', 'ترپ'], portfolio: ['بازطراحی کورس (دمو)'], prices: {}, accepting: true, visibility: 'public' },
  { username: 'tara', password: 'tara12345', name: 'تارا کیانی', title: 'اجرا و ضبط وکال', bio: 'بررسی وضوح وکال و جایگاه آن در همراهی. پروفایل نمایشی است.', specialties: ['Vocal', 'Arrangement'], services: ['ضبط وکال', 'تنظیم'], genres: ['پاپ', 'R&B', 'آلترناتیو'], portfolio: ['وضوح وکال (دمو)'], prices: {}, accepting: false, visibility: 'public' },
  { username: 'sam', password: 'sam12345', name: 'سام نیک‌پی', title: 'مسترینگ و شنود نهایی', bio: 'توجه به داینامیک و آماده‌سازی شنیداری نسخهٔ نهایی. پروفایل نمایشی است.', specialties: ['Mastering', 'Mixing'], services: ['مسترینگ', 'میکس'], genres: ['پاپ', 'راک', 'الکترونیک'], portfolio: ['پویایی مستر (دمو)'], prices: {}, accepting: true, visibility: 'public' },
  { username: 'nava', password: 'nava12345', name: 'نوا فرهمند (حساب قدیمی)', title: 'حساب متخصص قدیمی دمو', bio: 'حساب حفظ‌شده از نسخهٔ LocalStorage؛ پروفایل عمومی نیست.', specialties: ['Mixing'], services: [], genres: [], portfolio: [], prices: {}, accepting: false, visibility: 'private' },
]

const expertUsers = {}
for (const details of experts) {
  const user = await ensureUser({ username: details.username, password: details.password, name: details.name, role: 'expert' })
  expertUsers[details.username] = user
  await ensureExpertProfile(user, details)
}

async function ensureDemoSubscription(projectId) {
  const started = new Date()
  const expires = new Date(started.getTime() + 30 * 24 * 60 * 60 * 1000)
  const values = { artist: artist.id, role: 'artist', plan_id: 'artist_pro', plan_name: 'هنرمند حرفه‌ای', status: 'active', credits_total: 3, credits_remaining: 0, monthly_project_credits: 3, price_toman: 499000, started_at: started.toISOString(), expires_at: expires.toISOString(), is_demo: true }
  let subscription = null
  try { subscription = await pb.collection('subscriptions').getFirstListItem(`artist = "${artist.id}" && role = "artist" && status = "active"`) } catch (error) {
    if (error?.status !== 404) throw error
  }
  if (!subscription) {
    try { subscription = await pb.collection('subscriptions').getFirstListItem(`artist = "${artist.id}" && status = "active"`) } catch (error) {
      if (error?.status !== 404) throw error
    }
  }
  subscription = subscription
    ? await pb.collection('subscriptions').update(subscription.id, values)
    : await pb.collection('subscriptions').create(values)
  const transactions = [
    { role: 'artist', plan_id: 'artist_pro', subscription: subscription.id, amount_toman: 499000, type: 'allocation', amount: 3, description: '۳ اعتبار پروژهٔ پلن حرفه‌ای دمو', idempotency_key: 'seed:honarmand:allocation', is_demo: true },
    { role: 'artist', plan_id: 'artist_pro', subscription: subscription.id, amount_toman: 0, project: projectId, type: 'deduction', amount: -1, description: 'کسر یک اعتبار برای درخواست دمو', idempotency_key: 'seed:honarmand:direct:deduction', is_demo: true },
  ]
  for (const transaction of transactions) {
    let existing = null
    try { existing = await pb.collection('credit_transactions').getFirstListItem(`idempotency_key = "${transaction.idempotency_key}"`) } catch (error) {
      if (error?.status !== 404) throw error
    }
    if (existing) await pb.collection('credit_transactions').update(existing.id, { artist: artist.id, ...transaction })
    else await pb.collection('credit_transactions').create({ artist: artist.id, ...transaction })
  }
  return subscription
}

let directProject = await ensureRecord('projects', 'idempotency_key', 'seed:honarmand:direct', () => pb.collection('projects').create({
  title: 'بازبینی تعادل کیک و بیس · دمو',
  description: 'در ورس، کیک و بیس روی هم می‌افتند. لطفاً تعادل و وضوح بخش کم‌فرکانس را بررسی کن.',
  artist: artist.id, artist_name: artist.display_name,
  selected_expert: expertUsers.motekhases.id, expert_name: 'نوا فرهمند',
  service_type: 'میکس', genre: 'پاپ', budget: 0, request_type: 'direct', status: 'pending', credits_cost: 1,
  idempotency_key: 'seed:honarmand:direct',
}))
if (directProject.credits_cost !== 1) directProject = await pb.collection('projects').update(directProject.id, { credits_cost: 1 })
await ensureDemoSubscription(directProject.id)
await ensureProjectEvent(directProject.id, 'project_created', artist.id, { demo: true })
await ensureProjectNotification({ projectId: directProject.id, recipient: expertUsers.motekhases.id, actor: artist.id, type: 'direct_request', title: 'درخواست تازه برای بررسی موسیقی', description: 'یک هنرمند درخواست دمو برای دریافت نظر متخصص ثبت کرده است.' })

const publicProjects = [
  ['seed:public:arrangement', 'بازنگری انرژی کورس · دمو', 'ورود لایه‌های ساز در نیمهٔ دوم انرژی بخش‌ها را کم کرده؛ ساختار را بررسی کن.', 'تنظیم', 'هیپ‌هاپ'],
  ['seed:public:mastering', 'بررسی داینامیک مستر · دمو', 'ترنزینت درام‌ها حفظ شده اما پایان کورس کمی تخت شنیده می‌شود.', 'مسترینگ', 'الکترونیک'],
]
for (const [key, title, description, service, genre] of publicProjects) {
  const project = await ensureRecord('projects', 'idempotency_key', key, () => pb.collection('projects').create({ title, description, artist: artist.id, artist_name: artist.display_name, selected_expert: '', expert_name: '', service_type: service, genre, budget: 0, request_type: 'open', status: 'pending', credits_cost: 1, idempotency_key: key }))
  await ensureProjectEvent(project.id, 'project_created', artist.id, { demo: true, request_type: 'open' })
}

const demoSubscription = await pb.collection('subscriptions').getFirstListItem(`artist = "${artist.id}" && role = "artist" && plan_id = "artist_pro" && status = "active"`)
for (const [key, title] of publicProjects) {
  let project = await pb.collection('projects').getFirstListItem(`idempotency_key = "${key}"`)
  if (project.credits_cost !== 1) project = await pb.collection('projects').update(project.id, { credits_cost: 1 })
  const transactionKey = `${key}:deduction`
  const transaction = { project: project.id, subscription: demoSubscription.id, role: 'artist', plan_id: 'artist_pro', amount_toman: 0, type: 'deduction', amount: -1, description: `کسر یک اعتبار برای پروژهٔ دمو: ${title}`, idempotency_key: transactionKey, is_demo: true }
  let existing = null
  try { existing = await pb.collection('credit_transactions').getFirstListItem(`idempotency_key = "${transactionKey}"`) } catch (error) {
    if (error?.status !== 404) throw error
  }
  if (existing) await pb.collection('credit_transactions').update(existing.id, { artist: artist.id, ...transaction })
  else await pb.collection('credit_transactions').create({ artist: artist.id, ...transaction })
}

console.log(`Demo data is ready at ${baseUrl}. Existing accounts were preserved; no passwords were reset.`)
