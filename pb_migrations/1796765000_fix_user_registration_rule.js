// Keep public self-registration available for either supported workspace role.
migrate((app) => {
  const users = app.findCollectionByNameOrId('trackreview_users')
  users.createRule = '@request.body.active_role = "artist" || @request.body.active_role = "expert"'
  app.save(users)
}, (app) => {
  const users = app.findCollectionByNameOrId('trackreview_users')
  users.createRule = '@request.body.available_roles:length = 1 && ((@request.body.active_role = "artist" && @request.body.available_roles ?= "artist") || (@request.body.active_role = "expert" && @request.body.available_roles ?= "expert"))'
  app.save(users)
})
