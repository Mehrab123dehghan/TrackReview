/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3915517644")

  // update collection data
  unmarshal({
    "createRule": "@request.body.active_role = \"artist\" && @request.body.available_roles ?= \"artist\" || @request.body.active_role = \"expert\" && @request.body.available_roles ?= \"expert\""
  }, collection)

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3915517644")

  // update collection data
  unmarshal({
    "createRule": "@request.body.available_roles:length = 1 && ((@request.body.active_role = \"artist\" && @request.body.available_roles ?= \"artist\") || (@request.body.active_role = \"expert\" && @request.body.available_roles ?= \"expert\"))"
  }, collection)

  return app.save(collection)
})
