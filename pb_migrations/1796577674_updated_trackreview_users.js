/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3915517644")

  // update collection data
  unmarshal({
    "createRule": "@request.body.active_role = \"artist\""
  }, collection)

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3915517644")

  // update collection data
  unmarshal({
    "createRule": null
  }, collection)

  return app.save(collection)
})
