// Reproducible Phase 1 backend schema for TrackReview.
// PocketBase applies this migration automatically when `pocketbase serve` starts.
migrate((app) => {
  const addTimestamps = (collection) => {
    collection.fields.add(new AutodateField({ name: 'created', onCreate: true }))
    collection.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
  }
  const users = new Collection({
    type: 'auth',
    // PocketBase reserves `users`, so the app auth collection uses this explicit name.
    name: 'trackreview_users',
    listRule: '@request.auth.id != "" && id = @request.auth.id',
    viewRule: '@request.auth.id != "" && id = @request.auth.id',
    createRule: '@request.body.active_role = "artist" || @request.body.active_role = "expert"',
    updateRule: '@request.auth.id = id && @request.body.active_role:changed = false && @request.body.available_roles:changed = false && @request.body.account_status:changed = false',
    deleteRule: null,
    fields: [
      { name: 'username', type: 'text', required: true, min: 3, max: 80, pattern: '^[a-zA-Z0-9_-]+$' },
      { name: 'display_name', type: 'text', required: true, max: 100 },
      { name: 'active_role', type: 'select', required: true, maxSelect: 1, values: ['artist', 'expert'] },
      { name: 'available_roles', type: 'select', required: true, maxSelect: 2, values: ['artist', 'expert'] },
      { name: 'account_status', type: 'select', required: true, maxSelect: 1, values: ['active', 'suspended'] },
      { name: 'avatar', type: 'file', maxSelect: 1, maxSize: 2097152, mimeTypes: ['image/jpeg', 'image/png', 'image/webp'] },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_trackreview_users_username ON trackreview_users (username)', 'CREATE INDEX idx_trackreview_users_active_role ON trackreview_users (active_role)'],
    passwordAuth: { enabled: true, identityFields: ['username'] },
  })
  app.save(users)

  const artistProfiles = new Collection({
    type: 'base', name: 'artist_profiles',
    listRule: '@request.auth.id != "" && user = @request.auth.id',
    viewRule: '@request.auth.id != "" && user = @request.auth.id',
    createRule: '@request.auth.id != "" && user = @request.auth.id',
    updateRule: '@request.auth.id != "" && user = @request.auth.id && @request.body.user:changed = false',
    deleteRule: null,
    fields: [
      { name: 'user', type: 'relation', required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true },
      { name: 'biography', type: 'editor', max: 3000 },
      { name: 'preferred_genres', type: 'json' },
      { name: 'social_links', type: 'json' },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_artist_profiles_user ON artist_profiles (user)'],
  })
  addTimestamps(artistProfiles)
  app.save(artistProfiles)

  const expertProfiles = new Collection({
    type: 'base', name: 'expert_profiles',
    listRule: '@request.auth.id != "" && (profile_visibility = "public" || user = @request.auth.id)',
    viewRule: '@request.auth.id != "" && (profile_visibility = "public" || user = @request.auth.id)',
    createRule: '@request.auth.id != "" && user = @request.auth.id',
    updateRule: '@request.auth.id != "" && user = @request.auth.id && @request.body.user:changed = false && @request.body.average_rating:changed = false && @request.body.completed_projects:changed = false',
    deleteRule: null,
    fields: [
      { name: 'user', type: 'relation', required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true },
      { name: 'display_name', type: 'text', required: true, max: 100 },
      { name: 'professional_title', type: 'text', max: 120 },
      { name: 'biography', type: 'editor', max: 5000 },
      { name: 'specialties', type: 'select', maxSelect: 9, values: ['Mixing', 'Mastering', 'Vocal', 'Bass', 'Kick', 'EQ', 'Stereo', 'Arrangement', 'Other'] },
      { name: 'music_genres', type: 'json' },
      { name: 'portfolio_items', type: 'json' },
      { name: 'service_prices', type: 'json' },
      { name: 'accepting_requests', type: 'bool' },
      { name: 'profile_visibility', type: 'select', required: true, maxSelect: 1, values: ['private', 'public'] },
      { name: 'average_rating', type: 'number', min: 0, max: 5 },
      { name: 'completed_projects', type: 'number', min: 0 },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_expert_profiles_user ON expert_profiles (user)', 'CREATE INDEX idx_expert_profiles_visibility ON expert_profiles (profile_visibility)'],
  })
  addTimestamps(expertProfiles)
  app.save(expertProfiles)

  const projects = new Collection({
    type: 'base', name: 'projects',
    listRule: '@request.auth.id != "" && (artist = @request.auth.id || selected_expert = @request.auth.id || (request_type = "open" && status = "pending"))',
    viewRule: '@request.auth.id != "" && (artist = @request.auth.id || selected_expert = @request.auth.id || (request_type = "open" && status = "pending"))',
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { name: 'title', type: 'text', required: true, max: 120 },
      { name: 'description', type: 'editor', required: true, max: 5000 },
      { name: 'artist', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'artist_name', type: 'text', required: true, max: 100 },
      { name: 'selected_expert', type: 'relation', maxSelect: 1, collectionId: users.id },
      { name: 'expert_name', type: 'text', max: 100 },
      { name: 'service_type', type: 'text', required: true, max: 80 },
      { name: 'genre', type: 'text', max: 80 },
      { name: 'budget', type: 'number', min: 0 },
      { name: 'request_type', type: 'select', required: true, maxSelect: 1, values: ['direct', 'open'] },
      { name: 'status', type: 'select', required: true, maxSelect: 1, values: ['pending', 'accepted', 'in_progress', 'waiting_for_customer', 'delivered', 'revision_requested', 'completed', 'rejected', 'cancelled'] },
      { name: 'credits_cost', type: 'number', min: 0 },
      { name: 'idempotency_key', type: 'text', max: 120 },
      { name: 'accepted_at', type: 'date' },
      { name: 'delivered_at', type: 'date' },
      { name: 'completed_at', type: 'date' },
    ],
    indexes: ['CREATE INDEX idx_projects_artist_status ON projects (artist, status)', 'CREATE INDEX idx_projects_expert_status ON projects (selected_expert, status)', 'CREATE INDEX idx_projects_public_market ON projects (request_type, status)', 'CREATE UNIQUE INDEX idx_projects_idempotency_key ON projects (idempotency_key) WHERE idempotency_key <> ""'],
  })
  addTimestamps(projects)
  app.save(projects)

  const projectFiles = new Collection({
    type: 'base', name: 'project_files',
    listRule: '@request.auth.id != "" && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id || (project.request_type = "open" && project.status = "pending"))',
    viewRule: '@request.auth.id != "" && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id || (project.request_type = "open" && project.status = "pending"))',
    createRule: null,
    updateRule: null, deleteRule: null,
    fields: [
      { name: 'project', type: 'relation', required: true, maxSelect: 1, collectionId: projects.id },
      { name: 'uploaded_by', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'file', type: 'file', required: true, maxSelect: 1, maxSize: 52428800, mimeTypes: ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/wave'], protected: true },
      { name: 'file_type', type: 'select', required: true, maxSelect: 1, values: ['mp3', 'wav'] },
      { name: 'file_size', type: 'number', min: 1, max: 52428800 },
      { name: 'version_number', type: 'number', min: 1 },
      { name: 'version_description', type: 'text', max: 500 },
    ],
    indexes: ['CREATE INDEX idx_project_files_project_version ON project_files (project, version_number)'],
  })
  addTimestamps(projectFiles)
  app.save(projectFiles)

  const offers = new Collection({
    type: 'base', name: 'project_offers',
    listRule: '@request.auth.id != "" && (project.artist = @request.auth.id || expert = @request.auth.id)',
    viewRule: '@request.auth.id != "" && (project.artist = @request.auth.id || expert = @request.auth.id)',
    createRule: null,
    updateRule: null, deleteRule: null,
    fields: [
      { name: 'project', type: 'relation', required: true, maxSelect: 1, collectionId: projects.id },
      { name: 'expert', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'expert_name', type: 'text', required: true, max: 100 },
      { name: 'proposed_price', type: 'number', min: 0 },
      { name: 'message', type: 'editor', required: true, max: 2000 },
      { name: 'status', type: 'select', required: true, maxSelect: 1, values: ['pending', 'accepted', 'rejected', 'withdrawn'] },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_project_offer_one_per_expert ON project_offers (project, expert)', 'CREATE UNIQUE INDEX idx_project_offer_one_accepted ON project_offers (project) WHERE status = "accepted"'],
  })
  addTimestamps(offers)
  app.save(offers)

  const messages = new Collection({
    type: 'base', name: 'messages',
    listRule: '@request.auth.id != "" && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id)',
    viewRule: '@request.auth.id != "" && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id)',
    createRule: null,
    updateRule: '@request.auth.id != "" && sender != @request.auth.id && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id) && @request.body.message:changed = false && @request.body.sender:changed = false && @request.body.project:changed = false && @request.body.attachment:changed = false',
    deleteRule: null,
    fields: [
      { name: 'project', type: 'relation', required: true, maxSelect: 1, collectionId: projects.id },
      { name: 'sender', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'message', type: 'editor', required: true, max: 4000 },
      { name: 'attachment', type: 'file', maxSelect: 1, maxSize: 10485760, protected: true },
      { name: 'read_at', type: 'date' },
    ],
    indexes: ['CREATE INDEX idx_messages_project_created ON messages (project, created)'],
  })
  addTimestamps(messages)
  app.save(messages)

  const feedback = new Collection({
    type: 'base', name: 'feedback',
    listRule: '@request.auth.id != "" && (project.artist = @request.auth.id || expert = @request.auth.id)',
    viewRule: '@request.auth.id != "" && (project.artist = @request.auth.id || expert = @request.auth.id)',
    createRule: null,
    updateRule: null, deleteRule: null,
    fields: [
      { name: 'project', type: 'relation', required: true, maxSelect: 1, collectionId: projects.id },
      { name: 'expert', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'category', type: 'select', required: true, maxSelect: 1, values: ['Mixing', 'Mastering', 'Vocal', 'Bass', 'Kick', 'EQ', 'Stereo', 'Arrangement', 'Other'] },
      { name: 'title', type: 'text', required: true, max: 160 },
      { name: 'description', type: 'editor', required: true, max: 4000 },
      { name: 'timestamp', type: 'text', max: 20 },
      { name: 'suggested_fix', type: 'editor', required: true, max: 3000 },
    ],
    indexes: ['CREATE INDEX idx_feedback_project_created ON feedback (project, created)'],
  })
  addTimestamps(feedback)
  app.save(feedback)

  const notifications = new Collection({
    type: 'base', name: 'notifications',
    listRule: '@request.auth.id != "" && recipient = @request.auth.id',
    viewRule: '@request.auth.id != "" && recipient = @request.auth.id',
    createRule: null,
    updateRule: '@request.auth.id != "" && recipient = @request.auth.id && @request.body.recipient:changed = false && @request.body.actor:changed = false && @request.body.project:changed = false && @request.body.type:changed = false && @request.body.title:changed = false && @request.body.description:changed = false',
    deleteRule: null,
    fields: [
      { name: 'recipient', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'actor', type: 'relation', maxSelect: 1, collectionId: users.id },
      { name: 'project', type: 'relation', maxSelect: 1, collectionId: projects.id },
      { name: 'type', type: 'text', required: true, max: 50 },
      { name: 'title', type: 'text', required: true, max: 160 },
      { name: 'description', type: 'text', max: 500 },
      { name: 'is_read', type: 'bool' },
    ],
    indexes: ['CREATE INDEX idx_notifications_recipient_read ON notifications (recipient, is_read, created)'],
  })
  addTimestamps(notifications)
  app.save(notifications)

  const subscriptions = new Collection({
    type: 'base', name: 'subscriptions',
    listRule: '@request.auth.id != "" && artist = @request.auth.id',
    viewRule: '@request.auth.id != "" && artist = @request.auth.id',
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'artist', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'plan_name', type: 'text', required: true, max: 80 },
      { name: 'status', type: 'select', required: true, maxSelect: 1, values: ['active', 'expired', 'cancelled'] },
      { name: 'credits_total', type: 'number', min: 0 },
      { name: 'credits_remaining', type: 'number', min: 0 },
      { name: 'started_at', type: 'date' },
      { name: 'expires_at', type: 'date' },
      { name: 'is_demo', type: 'bool' },
    ],
    indexes: ['CREATE INDEX idx_subscriptions_artist_status ON subscriptions (artist, status)'],
  })
  addTimestamps(subscriptions)
  app.save(subscriptions)

  const creditTransactions = new Collection({
    type: 'base', name: 'credit_transactions',
    listRule: '@request.auth.id != "" && artist = @request.auth.id',
    viewRule: '@request.auth.id != "" && artist = @request.auth.id',
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'artist', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'project', type: 'relation', maxSelect: 1, collectionId: projects.id },
      { name: 'type', type: 'select', required: true, maxSelect: 1, values: ['allocation', 'deduction', 'refund', 'adjustment'] },
      { name: 'amount', type: 'number', required: true },
      { name: 'description', type: 'text', required: true, max: 300 },
      { name: 'idempotency_key', type: 'text', required: true, max: 120 },
      { name: 'is_demo', type: 'bool' },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_credit_transactions_idempotency ON credit_transactions (idempotency_key)', 'CREATE INDEX idx_credit_transactions_artist_created ON credit_transactions (artist, created)'],
  })
  addTimestamps(creditTransactions)
  app.save(creditTransactions)

  const reviews = new Collection({
    type: 'base', name: 'reviews',
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule: null,
    updateRule: null, deleteRule: null,
    fields: [
      { name: 'project', type: 'relation', required: true, maxSelect: 1, collectionId: projects.id },
      { name: 'artist', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'expert', type: 'relation', required: true, maxSelect: 1, collectionId: users.id },
      { name: 'rating', type: 'number', required: true, min: 1, max: 5 },
      { name: 'comment', type: 'editor', max: 2000 },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_reviews_one_per_project ON reviews (project)', 'CREATE INDEX idx_reviews_expert_created ON reviews (expert, created)'],
  })
  addTimestamps(reviews)
  app.save(reviews)

  const projectEvents = new Collection({
    type: 'base', name: 'project_events',
    listRule: '@request.auth.id != "" && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id)',
    viewRule: '@request.auth.id != "" && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id)',
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'project', type: 'relation', required: true, maxSelect: 1, collectionId: projects.id },
      { name: 'actor', type: 'relation', maxSelect: 1, collectionId: users.id },
      { name: 'event_type', type: 'text', required: true, max: 60 },
      { name: 'details', type: 'json' },
    ],
    indexes: ['CREATE INDEX idx_project_events_project_created ON project_events (project, created)'],
  })
  addTimestamps(projectEvents)
  app.save(projectEvents)
}, (app) => {
  const names = ['project_events', 'reviews', 'credit_transactions', 'subscriptions', 'notifications', 'feedback', 'messages', 'project_offers', 'project_files', 'projects', 'expert_profiles', 'artist_profiles', 'trackreview_users']
  for (const name of names) {
    try { app.delete(app.findCollectionByNameOrId(name)) } catch { /* allow rollback if a collection was already removed */ }
  }
})
