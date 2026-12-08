// Extend existing subscription and credit-ledger collections for role plans and project credits.
migrate((app) => {
  const experts = app.findCollectionByNameOrId('expert_profiles')
  experts.fields.add(new JSONField({ name: 'services' }))
  app.save(experts)

  const subscriptions = app.findCollectionByNameOrId('subscriptions')
  subscriptions.fields.add(new TextField({ name: 'role', max: 20 }))
  subscriptions.fields.add(new TextField({ name: 'plan_id', max: 40 }))
  subscriptions.fields.add(new NumberField({ name: 'monthly_project_credits', min: 0, max: 1000 }))
  subscriptions.fields.add(new NumberField({ name: 'price_toman', min: 0, max: 1000000000 }))
  app.save(subscriptions)
  const legacySubscriptions = app.findRecordsByFilter('subscriptions', 'plan_id = ""', '-created', 1000, 0)
  for (const subscription of legacySubscriptions) {
    // Old service-credit balances cannot be translated into monthly project credits safely.
    if (subscription.getString('status') === 'active') subscription.set('status', 'cancelled')
    subscription.set('role', 'artist')
    subscription.set('plan_id', 'legacy_service_credits')
    subscription.set('monthly_project_credits', 0)
    subscription.set('price_toman', 0)
    app.save(subscription)
  }
  subscriptions.indexes.push('CREATE INDEX idx_subscriptions_artist_role_status ON subscriptions (artist, role, status)')
  subscriptions.indexes.push('CREATE UNIQUE INDEX idx_subscriptions_one_active_role ON subscriptions (artist, role) WHERE status = "active"')
  app.save(subscriptions)

  const transactions = app.findCollectionByNameOrId('credit_transactions')
  const amountField = transactions.fields.getByName('amount')
  amountField.required = false // Free plans need a valid zero-credit ledger entry.
  transactions.fields.add(new TextField({ name: 'role', max: 20 }))
  transactions.fields.add(new TextField({ name: 'plan_id', max: 40 }))
  transactions.fields.add(new NumberField({ name: 'amount_toman', min: 0, max: 1000000000 }))
  transactions.fields.add(new RelationField({ name: 'subscription', collectionId: subscriptions.id, maxSelect: 1, cascadeDelete: false }))
  app.save(transactions)
}, (app) => {
  const experts = app.findCollectionByNameOrId('expert_profiles')
  experts.fields.removeByName('services')
  app.save(experts)

  const transactions = app.findCollectionByNameOrId('credit_transactions')
  transactions.fields.getByName('amount').required = true
  for (const name of ['role', 'plan_id', 'amount_toman', 'subscription']) transactions.fields.removeByName(name)
  app.save(transactions)

  const subscriptions = app.findCollectionByNameOrId('subscriptions')
  subscriptions.indexes = subscriptions.indexes.filter((index) => !index.includes('idx_subscriptions_artist_role_status') && !index.includes('idx_subscriptions_one_active_role'))
  for (const name of ['role', 'plan_id', 'monthly_project_credits', 'price_toman']) subscriptions.fields.removeByName(name)
  app.save(subscriptions)
})
