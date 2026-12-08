// Server-side business rules for actions that must not be trusted to the browser.
// PocketBase JS hooks are bundled into the PocketBase process; no second API server is needed.

routerAdd('POST', '/api/trackreview/activate-role', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const user = event.auth
  if (!user) return tr.jsonError(event, 401, 'ابتدا وارد حساب شو.')
  const role = event.requestInfo().body.role
  if (role !== 'artist' && role !== 'expert') return tr.jsonError(event, 400, 'نقش معتبر نیست.')
  if (!user.getStringSlice('available_roles').includes(role)) {
    user.set('available_roles+', role)
    user.set('active_role', role)
    $app.save(user)
  }
  return event.json(200, { record: user.publicExport() })
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/switch-role', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  try {
    const user = event.auth
    if (!user) return tr.jsonError(event, 401, 'ابتدا وارد حساب شو.')
    const role = event.requestInfo().body.role
    if ((role !== 'artist' && role !== 'expert') || !tr.hasRole(user, role)) return tr.jsonError(event, 403, 'این نقش برای حساب فعال نیست.')
    user.set('active_role', role)
    $app.save(user)
    return event.json(200, { record: user.publicExport() })
  } catch (error) {
    console.error('TrackReview switch-role error:', error)
    return tr.jsonError(event, 400, 'تغییر نقش انجام نشد؛ دوباره وارد حساب شو.')
  }
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/subscriptions/ensure-free', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const user = event.auth
  const role = String(event.requestInfo().body.role || '')
  if (!user || !['artist', 'expert'].includes(role) || !tr.hasRole(user, role)) return tr.jsonError(event, 403, 'نقش این حساب معتبر نیست.')
  try {
    let subscription
    $app.runInTransaction((tx) => { subscription = tr.ensureFreePlan(tx, user, role) })
    return event.json(200, { subscription: subscription.publicExport() })
  } catch (error) { return tr.jsonError(event, 400, error.message) }
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/subscriptions/demo', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const user = event.auth
  const body = event.requestInfo().body
  const planId = String(body.plan_id || '')
  const plan = tr.PLANS[planId]
  const role = plan?.role
  const key = String(body.idempotency_key || '')
  if (!user || !plan || !role || !tr.hasRole(user, role) || plan.rank < 1 || key.length < 12 || key.length > 120) return tr.jsonError(event, 400, 'پلن یا شناسهٔ درخواست معتبر نیست.')
  let output
  try {
    $app.runInTransaction((tx) => {
      let previous = null
      try { previous = tx.findFirstRecordByData(tr.CREDITS, 'idempotency_key', key) } catch { /* first submission */ }
      if (previous) {
        if (previous.getString('artist') !== user.id || previous.getString('role') !== role || previous.getString('plan_id') !== planId) throw new Error('شناسهٔ این تراکنش قبلاً برای درخواست دیگری استفاده شده است.')
        output = { alreadyProcessed: true, transaction: previous.publicExport() }
        return
      }
      let active = null
      try { active = tr.getActiveSubscription(tx, user.id, role) } catch { /* no active subscription */ }
      if (active) {
        const currentPlan = tr.PLANS[active.getString('plan_id')]
        if (!currentPlan) throw new Error('پلن فعلی قابل ارتقا نیست؛ با پشتیبانی پروژه تماس بگیر.')
        if (active.getString('plan_id') === planId) throw new Error('این پلن هم‌اکنون فعال است؛ برای شارژ دوباره صبر کن تا دوره تمام شود.')
        if (plan.rank <= currentPlan.rank) throw new Error('فقط امکان ارتقا به پلن بالاتر وجود دارد؛ پلن فعلی تا پایان دوره فعال می‌ماند.')
        active.set('status', 'cancelled')
        tx.save(active)
      }
      const now = new Date()
      const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
      const subscription = tr.newRecord(tx, tr.SUBSCRIPTIONS, {
        artist: user.id, role, plan_id: planId, plan_name: plan.name, status: 'active', credits_total: plan.credits,
        credits_remaining: plan.credits, monthly_project_credits: plan.credits, price_toman: plan.price,
        started_at: now.toISOString(), expires_at: expires.toISOString(), is_demo: true,
      })
      const transaction = tr.newRecord(tx, tr.CREDITS, {
        artist: user.id, project: '', subscription: subscription.id, role, plan_id: planId,
        type: 'allocation', amount: plan.credits, amount_toman: plan.price,
        description: `پرداخت آزمایشی پلن ${plan.name}`, idempotency_key: key, is_demo: true,
      })
      output = { subscription: subscription.publicExport(), transaction: transaction.publicExport(), balance: plan.credits }
    })
    return event.json(200, output)
  } catch (error) {
    return tr.jsonError(event, 400, error.message)
  }
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/projects', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const artist = event.auth
  if (!artist || !tr.hasRole(artist, 'artist')) return tr.jsonError(event, 403, 'این کار فقط برای هنرمند است.')
  const body = event.requestInfo().body
  const key = String(body.idempotency_key || '')
  const title = String(body.title || '').trim()
  const description = String(body.description || '').trim()
  const serviceType = String(body.service_type || '').trim()
  const requestType = body.request_type
  const uploads = event.findUploadedFiles('file')
  if (title.length < 2 || description.length < 20 || serviceType.length < 2 || !['direct', 'open'].includes(requestType) || key.length < 12 || key.length > 120) {
    return tr.jsonError(event, 400, 'عنوان، شرح، خدمت یا شناسهٔ درخواست معتبر نیست.')
  }
  if (uploads.length !== 1) return tr.jsonError(event, 400, 'برای ساخت پروژه دقیقاً یک فایل MP3 یا WAV لازم است.')
  const upload = uploads[0]
  const originalName = String(upload.originalName || upload.name || '')
  const extension = originalName.split('.').pop().toLowerCase()
  if (!['mp3', 'wav'].includes(extension) || upload.size > 50 * 1024 * 1024) return tr.jsonError(event, 400, 'فقط فایل MP3 یا WAV حداکثر ۵۰ مگابایت پذیرفته می‌شود.')
  if (requestType === 'direct' && !body.selected_expert) return tr.jsonError(event, 400, 'برای درخواست مستقیم متخصص را انتخاب کن.')
  if (requestType === 'open' && body.selected_expert) return tr.jsonError(event, 400, 'درخواست عمومی نباید متخصص انتخاب‌شده داشته باشد.')

  let output
  try {
    $app.runInTransaction((tx) => {
      try {
        const previous = tx.findFirstRecordByData(tr.PROJECTS, 'idempotency_key', key)
        if (previous.getString('artist') !== artist.id) throw new Error('این شناسهٔ درخواست قبلاً استفاده شده است.')
        output = { project: previous.publicExport(), alreadyProcessed: true }
        return
      } catch (error) {
        if (String(error.message).includes('قبلاً استفاده')) throw error
      }
      let expertId = ''
      const cost = 1
      if (requestType === 'direct') {
        const expertIdInput = String(body.selected_expert)
        const profile = tx.findFirstRecordByFilter('expert_profiles', 'user = {:user} && profile_visibility = "public" && accepting_requests = true', { user: expertIdInput })
        expertId = profile.getString('user')
        if (!tr.getServices(profile).includes(serviceType)) throw new Error('این متخصص خدمت انتخاب‌شده را در پروفایلش ثبت نکرده است.')
      }
      const project = tr.newRecord(tx, tr.PROJECTS, {
        title, description, artist: artist.id, artist_name: artist.getString('display_name'), selected_expert: expertId,
        expert_name: expertId ? tx.findFirstRecordByFilter('expert_profiles', 'user = {:user}', { user: expertId }).getString('display_name') : '',
        service_type: serviceType, genre: String(body.genre || '').trim(),
        budget: Math.max(0, Number(body.budget || 0)), request_type: requestType,
        status: 'pending', credits_cost: cost, idempotency_key: key,
      })
      tr.applyCredit(tx, artist.id, project.id, 1, `ساخت پروژه ${title}`, `${key}:deduction`, 'deduction')
      const fileRecord = new Record(tx.findCollectionByNameOrId('project_files'))
      fileRecord.load({ project: project.id, uploaded_by: artist.id, file: upload, file_type: extension, file_size: upload.size, version_number: 1, version_description: String(body.version_description || 'نسخهٔ اولیه') })
      tx.save(fileRecord)
      tr.createEvent(tx, project.id, artist.id, 'project_created', { request_type: requestType })
      if (expertId) tr.createNotification(tx, expertId, artist.id, project.id, 'direct_request', 'درخواست تازه برای بررسی موسیقی', title)
      output = { project: project.publicExport(), balance: tr.getActiveSubscription(tx, artist.id, 'artist').getInt('credits_remaining') }
    })
    return event.json(201, output)
  } catch (error) {
    return tr.jsonError(event, 400, error.message)
  }
}, $apis.requireAuth(), $apis.bodyLimit(52 * 1024 * 1024))

routerAdd('POST', '/api/trackreview/projects/{projectId}/transition', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const actor = event.auth
  let project = tr.findProject($app, event.request.pathValue('projectId'))
  if (!actor || !project) return tr.jsonError(event, 404, 'پروژه پیدا نشد.')
  const body = event.requestInfo().body
  const next = String(body.status || '')
  const current = project.getString('status')
  const isArtist = project.getString('artist') === actor.id && tr.hasRole(actor, 'artist')
  const isExpert = project.getString('selected_expert') === actor.id && tr.hasRole(actor, 'expert')
  const allowed = (isArtist && ((current === 'delivered' && ['revision_requested', 'completed', 'waiting_for_customer'].includes(next)) || (current === 'waiting_for_customer' && next === 'completed') || (['pending', 'accepted'].includes(current) && next === 'cancelled')))
    || (isExpert && ((current === 'pending' && ['accepted', 'rejected'].includes(next)) || (current === 'accepted' && next === 'in_progress') || (current === 'waiting_for_customer' && next === 'in_progress') || (current === 'revision_requested' && next === 'in_progress') || (current === 'in_progress' && next === 'delivered')))
  if (!allowed) return tr.jsonError(event, 403, 'این تغییر وضعیت برای حساب تو یا وضعیت فعلی مجاز نیست.')
  try {
    $app.runInTransaction((tx) => {
      const fresh = tx.findRecordById(tr.PROJECTS, project.id)
      if (fresh.getString('status') !== current) throw new Error('وضعیت پروژه هم‌زمان تغییر کرده؛ صفحه را تازه کن.')
      fresh.set('status', next)
      const now = new Date().toISOString()
      if (next === 'accepted') fresh.set('accepted_at', now)
      if (next === 'delivered') fresh.set('delivered_at', now)
      if (next === 'completed') fresh.set('completed_at', now)
      tx.save(fresh)
      tr.createEvent(tx, fresh.id, actor.id, 'status_changed', { from: current, to: next, reason: String(body.reason || '') })
      const recipient = isArtist ? fresh.getString('selected_expert') : fresh.getString('artist')
      tr.createNotification(tx, recipient, actor.id, fresh.id, 'status_changed', `وضعیت پروژه تغییر کرد: ${next}`, fresh.getString('title'))
      project = fresh
    })
    return event.json(200, { project: project.publicExport() })
  } catch (error) { return tr.jsonError(event, 409, error.message) }
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/projects/{projectId}/messages', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const sender = event.auth
  const project = tr.findProject($app, event.request.pathValue('projectId'))
  if (!sender || !project) return tr.jsonError(event, 404, 'پروژه پیدا نشد.')
  const isArtist = project.getString('artist') === sender.id
  const isExpert = project.getString('selected_expert') === sender.id
  const message = String(event.requestInfo().body.message || '').trim()
  if ((!isArtist && !isExpert) || !message || message.length > 4000 || ['completed', 'cancelled', 'rejected'].includes(project.getString('status'))) return tr.jsonError(event, 403, 'پیام برای این پروژه مجاز نیست.')
  try {
    let created
    $app.runInTransaction((tx) => {
      created = tr.newRecord(tx, 'messages', { project: project.id, sender: sender.id, message, read_at: '' })
      tr.createEvent(tx, project.id, sender.id, 'message_sent', {})
      tr.createNotification(tx, isArtist ? project.getString('selected_expert') : project.getString('artist'), sender.id, project.id, 'new_message', 'پیام تازه در پروژه', message.slice(0, 100))
    })
    return event.json(201, { message: created.publicExport() })
  } catch (error) { return tr.jsonError(event, 400, error.message) }
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/projects/{projectId}/feedback', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const expert = event.auth
  const project = tr.findProject($app, event.request.pathValue('projectId'))
  if (!expert || !project || project.getString('selected_expert') !== expert.id || !tr.hasRole(expert, 'expert')) return tr.jsonError(event, 403, 'فقط متخصص تخصیص‌یافته می‌تواند فیدبک بدهد.')
  const body = event.requestInfo().body
  const title = String(body.title || '').trim()
  const description = String(body.description || '').trim()
  const fix = String(body.suggested_fix || '').trim()
  if (!title || description.length < 20 || !fix || !['in_progress', 'revision_requested', 'delivered'].includes(project.getString('status'))) return tr.jsonError(event, 400, 'پروژه یا متن فیدبک کامل و آمادهٔ تحویل نیست.')
  try {
    let created
    $app.runInTransaction((tx) => {
      const fresh = tx.findRecordById(tr.PROJECTS, project.id)
      created = tr.newRecord(tx, 'feedback', { project: fresh.id, expert: expert.id, category: body.category, title, description, timestamp: String(body.timestamp || ''), suggested_fix: fix })
      if (fresh.getString('status') !== 'delivered') {
        fresh.set('status', 'delivered')
        fresh.set('delivered_at', new Date().toISOString())
      }
      tx.save(fresh)
      tr.createEvent(tx, fresh.id, expert.id, 'feedback_delivered', { feedback: created.id })
      tr.createNotification(tx, fresh.getString('artist'), expert.id, fresh.id, 'project_delivered', 'فیدبک آماده شد', title)
    })
    return event.json(201, { feedback: created.publicExport() })
  } catch (error) { return tr.jsonError(event, 400, error.message) }
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/projects/{projectId}/files', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const artist = event.auth
  const project = tr.findProject($app, event.request.pathValue('projectId'))
  const uploads = event.findUploadedFiles('file')
  if (!artist || !project || project.getString('artist') !== artist.id || !tr.hasRole(artist, 'artist')) return tr.jsonError(event, 403, 'فقط هنرمند صاحب پروژه می‌تواند نسخهٔ تازه بارگذاری کند.')
  if (!['accepted', 'in_progress', 'revision_requested'].includes(project.getString('status'))) return tr.jsonError(event, 400, 'در وضعیت فعلی امکان بارگذاری نسخهٔ تازه نیست.')
  if (uploads.length !== 1) return tr.jsonError(event, 400, 'یک فایل MP3 یا WAV انتخاب کن.')
  const upload = uploads[0]
  const originalName = String(upload.originalName || upload.name || '')
  const extension = originalName.split('.').pop().toLowerCase()
  if (!['mp3', 'wav'].includes(extension) || upload.size > 50 * 1024 * 1024) return tr.jsonError(event, 400, 'فقط فایل MP3 یا WAV حداکثر ۵۰ مگابایت پذیرفته می‌شود.')
  try {
    let created
    $app.runInTransaction((tx) => {
      const files = tx.findRecordsByFilter('project_files', 'project = {:project}', '-version_number', 1, 0, { project: project.id })
      const nextVersion = files.length ? files[0].getInt('version_number') + 1 : 1
      const fileRecord = new Record(tx.findCollectionByNameOrId('project_files'))
      fileRecord.load({ project: project.id, uploaded_by: artist.id, file: upload, file_type: extension, file_size: upload.size, version_number: nextVersion, version_description: String(event.requestInfo().body.version_description || '') })
      tx.save(fileRecord)
      tr.createEvent(tx, project.id, artist.id, 'file_version_uploaded', { version_number: nextVersion })
      created = fileRecord.publicExport()
    })
    return event.json(201, { file: created })
  } catch (error) { return tr.jsonError(event, 400, error.message) }
}, $apis.requireAuth(), $apis.bodyLimit(52 * 1024 * 1024))

routerAdd('POST', '/api/trackreview/projects/{projectId}/offers', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const expert = event.auth
  const project = tr.findProject($app, event.request.pathValue('projectId'))
  const body = event.requestInfo().body
  const message = String(body.message || '').trim()
  const price = Number(body.proposed_price || 0)
  if (!expert || !tr.hasRole(expert, 'expert') || !project || project.getString('request_type') !== 'open' || project.getString('status') !== 'pending') return tr.jsonError(event, 403, 'این درخواست عمومی دیگر برای پیشنهاد باز نیست.')
  if (message.length < 15 || !Number.isFinite(price) || price < 0) return tr.jsonError(event, 400, 'پیام پیشنهاد باید دست‌کم ۱۵ نویسه باشد و مبلغ معتبر وارد شود.')
  try {
    let offer
    $app.runInTransaction((tx) => {
      let profile
      try {
        profile = tx.findFirstRecordByFilter('expert_profiles', 'user = {:user} && profile_visibility = "public" && accepting_requests = true', { user: expert.id })
      } catch {
        throw new Error('برای پیشنهاد به پروژهٔ عمومی، پروفایلت را عمومی کن و پذیرش درخواست را روشن کن.')
      }
      if (!tr.getServices(profile).includes(project.getString('service_type'))) throw new Error('این خدمت در پروفایل متخصص ثبت نشده است؛ خدمت پروژه یا پروفایل را با هم تطبیق بدهید.')
      offer = tr.newRecord(tx, 'project_offers', { project: project.id, expert: expert.id, expert_name: profile.getString('display_name'), proposed_price: price, message, status: 'pending' })
      tr.createEvent(tx, project.id, expert.id, 'offer_created', { offer: offer.id })
      tr.createNotification(tx, project.getString('artist'), expert.id, project.id, 'new_offer', 'پیشنهاد متخصص تازه', profile.getString('display_name'))
    })
    return event.json(201, { offer: offer.publicExport() })
  } catch (error) { return tr.jsonError(event, 400, error.message) }
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/offers/{offerId}/accept', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const artist = event.auth
  if (!artist || !tr.hasRole(artist, 'artist')) return tr.jsonError(event, 403, 'فقط هنرمند می‌تواند پیشنهاد را بپذیرد.')
  try {
    let result
    $app.runInTransaction((tx) => {
      const offer = tx.findRecordById('project_offers', event.request.pathValue('offerId'))
      const project = tx.findRecordById(tr.PROJECTS, offer.getString('project'))
      if (project.getString('artist') !== artist.id || project.getString('status') !== 'pending' || project.getString('request_type') !== 'open' || offer.getString('status') !== 'pending') throw new Error('این پیشنهاد دیگر برای پذیرش معتبر نیست.')
      const profile = tx.findFirstRecordByFilter('expert_profiles', 'user = {:user}', { user: offer.getString('expert') })
      if (!tr.getServices(profile).includes(project.getString('service_type'))) throw new Error('خدمت پروژه در پروفایل متخصص ثبت نشده است؛ پیشنهاد را نمی‌توان پذیرفت.')
      project.set('selected_expert', offer.getString('expert'))
      project.set('expert_name', profile.getString('display_name'))
      project.set('status', 'accepted')
      project.set('accepted_at', new Date().toISOString())
      tx.save(project)
      offer.set('status', 'accepted')
      tx.save(offer)
      const others = tx.findRecordsByFilter('project_offers', 'project = {:project} && id != {:offer} && status = "pending"', '', 200, 0, { project: project.id, offer: offer.id })
      for (const other of others) {
        other.set('status', 'rejected')
        tx.save(other)
        tr.createNotification(tx, other.getString('expert'), artist.id, project.id, 'offer_rejected', 'پیشنهاد دیگری انتخاب شد', project.getString('title'))
      }
      tr.createEvent(tx, project.id, artist.id, 'offer_accepted', { offer: offer.id })
      tr.createNotification(tx, offer.getString('expert'), artist.id, project.id, 'offer_accepted', 'پیشنهادت پذیرفته شد', project.getString('title'))
      result = { project: project.publicExport(), offer: offer.publicExport() }
    })
    return event.json(200, result)
  } catch (error) { return tr.jsonError(event, 409, error.message) }
}, $apis.requireAuth())

routerAdd('POST', '/api/trackreview/projects/{projectId}/reviews', (event) => {
  const tr = require(`${__hooks}/lib/trackreview.js`)
  const artist = event.auth
  const project = tr.findProject($app, event.request.pathValue('projectId'))
  const body = event.requestInfo().body
  const rating = Number(body.rating)
  const comment = String(body.comment || '').trim()
  if (!artist || !tr.hasRole(artist, 'artist') || !project || project.getString('artist') !== artist.id || project.getString('status') !== 'completed') return tr.jsonError(event, 403, 'فقط هنرمند همان پروژهٔ تکمیل‌شده می‌تواند امتیاز ثبت کند.')
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length > 2000) return tr.jsonError(event, 400, 'امتیاز باید بین ۱ تا ۵ باشد و نظر حداکثر ۲۰۰۰ نویسه داشته باشد.')
  try {
    let review
    $app.runInTransaction((tx) => {
      review = tr.newRecord(tx, 'reviews', { project: project.id, artist: artist.id, expert: project.getString('selected_expert'), rating, comment })
      const all = tx.findRecordsByFilter('reviews', 'expert = {:expert}', '', 500, 0, { expert: project.getString('selected_expert') })
      const average = all.reduce((sum, record) => sum + record.getInt('rating'), 0) / all.length
      const profile = tx.findFirstRecordByFilter('expert_profiles', 'user = {:user}', { user: project.getString('selected_expert') })
      profile.set('average_rating', Math.round(average * 100) / 100)
      profile.set('completed_projects', profile.getInt('completed_projects') + 1)
      tx.save(profile)
      tr.createEvent(tx, project.id, artist.id, 'review_created', { review: review.id, rating })
    })
    return event.json(201, { review: review.publicExport() })
  } catch (error) { return tr.jsonError(event, 409, error.message) }
}, $apis.requireAuth())
