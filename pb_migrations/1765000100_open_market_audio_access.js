// Pending public projects share their audio with authenticated marketplace participants.
migrate((app) => {
  const files = app.findCollectionByNameOrId('project_files')
  files.listRule = '@request.auth.id != "" && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id || (project.request_type = "open" && project.status = "pending"))'
  files.viewRule = files.listRule
  app.save(files)
}, (app) => {
  const files = app.findCollectionByNameOrId('project_files')
  files.listRule = '@request.auth.id != "" && (project.artist = @request.auth.id || project.selected_expert = @request.auth.id)'
  files.viewRule = files.listRule
  app.save(files)
})
