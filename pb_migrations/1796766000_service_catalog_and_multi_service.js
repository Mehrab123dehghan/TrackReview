// Add structured multi-service data without removing existing values.
migrate((app) => {
  const aliases = new Map([
    ['mix', 'mixing'], ['mixing', 'mixing'], ['میکس', 'mixing'],
    ['master', 'mastering'], ['mastering', 'mastering'], ['مسترینگ', 'mastering'],
    ['vocal', 'vocal-processing'], ['پردازش وکال', 'vocal-processing'],
    ['vocal editing', 'vocal-editing'], ['ویرایش وکال', 'vocal-editing'],
    ['arrangement', 'arrangement'], ['تنظیم', 'arrangement'], ['composition', 'composition'], ['آهنگسازی', 'composition'],
    ['تولید', 'beatmaking'], ['beatmaking', 'beatmaking'], ['bass', 'bass-review'], ['kick', 'kick-review'], ['eq', 'eq-review'], ['stereo', 'stereo-review'], ['other', 'track-feedback'],
  ])
  const serviceIds = (values) => [...new Set((Array.isArray(values) ? values : []).map((value) => String(value || '').trim().toLowerCase()).map((value) => aliases.get(value) || value).filter(Boolean))]
  const projects = app.findCollectionByNameOrId('projects')
  projects.fields.add(new JSONField({ name: 'service_types' }))
  app.save(projects)
  for (const project of app.findRecordsByFilter('projects', '', '-created', 5000, 0)) {
    project.set('service_types', serviceIds([project.getString('service_type')]))
    app.save(project)
  }

  const offers = app.findCollectionByNameOrId('project_offers')
  offers.fields.add(new JSONField({ name: 'service_types' }))
  app.save(offers)
  for (const offer of app.findRecordsByFilter('project_offers', '', '-created', 5000, 0)) {
    try { offer.set('service_types', app.findRecordById('projects', offer.getString('project')).get('service_types') || []) } catch { offer.set('service_types', []) }
    app.save(offer)
  }

  const feedback = app.findCollectionByNameOrId('feedback')
  feedback.fields.add(new JSONField({ name: 'service_types' }))
  app.save(feedback)
  for (const item of app.findRecordsByFilter('feedback', '', '-created', 5000, 0)) {
    try { item.set('service_types', app.findRecordById('projects', item.getString('project')).get('service_types') || []) } catch { item.set('service_types', []) }
    app.save(item)
  }

  const artists = app.findCollectionByNameOrId('artist_profiles')
  artists.fields.add(new JSONField({ name: 'preferred_services' }))
  app.save(artists)
}, (app) => {
  for (const [collection, field] of [['projects', 'service_types'], ['project_offers', 'service_types'], ['feedback', 'service_types'], ['artist_profiles', 'preferred_services']]) {
    const record = app.findCollectionByNameOrId(collection)
    record.fields.removeByName(field)
    app.save(record)
  }
})
