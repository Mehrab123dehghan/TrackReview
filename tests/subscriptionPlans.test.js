import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getUpgradeablePlans, subscriptionPlans } from '../src/data/subscriptionPlans.js'

test('only higher paid plans are offered for each role', () => {
  assert.deepEqual(getUpgradeablePlans('artist', 'artist_free').map((p) => p.id), ['artist_starter', 'artist_pro', 'artist_studio'])
  assert.deepEqual(getUpgradeablePlans('artist', 'artist_pro').map((p) => p.id), ['artist_studio'])
  assert.deepEqual(getUpgradeablePlans('expert', 'expert_pro').map((p) => p.id), ['expert_studio'])
  assert.deepEqual(getUpgradeablePlans('expert', 'expert_studio'), [])
})

test('SQL demo catalog matches displayed prices, credits and ranks', () => {
  const sql = readFileSync(new URL('../supabase/proposals/activate_demo_subscription.sql', import.meta.url), 'utf8')
  const rows = [...sql.matchAll(/\('([^']+)', '([^']+)', '([^']+)', (\d+), (\d+), (\d+)\)/g)]
  assert.equal(rows.length, subscriptionPlans.length)
  for (const [, id, role, name, price, credits, rank] of rows) {
    const plan = subscriptionPlans.find((item) => item.id === id)
    assert.ok(plan, id)
    assert.deepEqual([role, name, +price, +credits, +rank], [plan.role, plan.name, plan.monthlyPrice, plan.credits, plan.rank])
  }
})
