import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sampleBusinesses } from '../src/data/demo/demoExamples.ts'
import { cashSessionTotals } from '../src/data/demo/cashPolicy.ts'

const key = 'assistant-pyme.e1a2.demo.v1'
let moduleNumber = 0
async function openDemo(saved) {
  const values = new Map(saved ? [[key, JSON.stringify(saved)]] : [])
  globalThis.window = { localStorage: {
    getItem: name => values.get(name) ?? null,
    setItem: (name, value) => values.set(name, value),
  } }
  const module = await import('../src/data/demo/demoStore.ts?test=' + (++moduleNumber))
  return { ...module, saved: () => JSON.parse(values.get(key)) }
}

test('three distinct businesses have a complete, linked sample workflow', async () => {
  const demo = await openDemo()
  const snapshot = demo.demoStore.getSnapshot()
  assert.deepEqual(demo.listDemoBusinesses(snapshot).map(b => b.name),
    ['Harbor & Finch Coffee', 'Northline Outfitters', 'Juniper & Ink'])
  for (const [index, business] of sampleBusinesses.entries()) {
    assert.equal(demo.listDemoLocations(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoCatalog(snapshot, business.id).length, 12)
    assert.equal(demo.listDemoSuppliers(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoPurchases(snapshot, business.id).length, 8)
    assert.equal(demo.listDemoSales(snapshot, business.id).length, [153, 123, 93][index])
    assert.equal(demo.listDemoExpenses(snapshot, business.id).length, 62)
    assert.equal(demo.listDemoCashSessions(snapshot, business.id).length, 31)
    assert.equal(demo.listDemoFinancialAccounts(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoTeamMembers(snapshot, business.id).length, 3)
    assert.ok(demo.listDemoTeamMembers(snapshot, business.id).every(member => member.displayName?.includes(' ')))
    assert.ok(demo.listDemoQrIntents(snapshot, business.id).length > 3)
    assert.ok(new Set(demo.listDemoSales(snapshot, business.id).map(sale => sale.createdAt.slice(0, 10))).size >= 30)
    assert.ok(demo.listDemoInventoryMovements(snapshot, business.id).length > 0)
  }
  assert.equal(demo.listDemoCatalog(snapshot, 'unknown-business').length, 0)
})

test('stock, cash, payments, and QR records reconcile without cross-company references', async () => {
  const demo = await openDemo()
  const snapshot = demo.demoStore.getSnapshot()
  for (const business of sampleBusinesses) {
    const balances = new Map()
    for (const movement of demo.listDemoInventoryMovements(snapshot, business.id)) {
      assert.equal(snapshot.catalogItemsById[movement.catalogItemId].businessId, business.id)
      assert.equal(snapshot.locationsById[movement.locationId].businessId, business.id)
      const stockKey = movement.locationId + ':' + movement.catalogItemId
      balances.set(stockKey, (balances.get(stockKey) ?? 0) + movement.deltaMilli)
    }
    assert.ok([...balances.values()].every(quantity => quantity >= 0))
    for (const sale of demo.listDemoSales(snapshot, business.id)) {
      assert.equal(sale.totalCents, sale.lines.reduce((sum, line) => sum + line.lineTotalCents, 0) - sale.discountCents)
      assert.equal(sale.totalCents, sale.payments.reduce((sum, payment) => sum + payment.amountCents, 0))
      for (const line of sale.lines) assert.equal(snapshot.catalogItemsById[line.catalogItemId].businessId, business.id)
    }
    const closed = demo.listDemoCashSessions(snapshot, business.id).filter(session => session.status === 'CERRADA')
    assert.equal(closed.length, 30)
    for (const session of closed) {
      const totals = cashSessionTotals(session, demo.listDemoSales(snapshot, business.id), demo.listDemoExpenses(snapshot, business.id))
      assert.equal(session.closeSnapshot.differenceCents, 0)
      assert.equal(session.closeSnapshot.expectedCashCents, totals.expectedCashCents)
      assert.deepEqual([...session.closeSnapshot.saleIds].sort(), totals.saleIds.sort())
      assert.deepEqual([...session.closeSnapshot.expenseIds].sort(), totals.expenseIds.sort())
    }
    const approved = demo.listDemoQrIntents(snapshot, business.id).find(intent => intent.status === 'SIMULADO_APROBADO')
    assert.equal(snapshot.salesById[approved.saleId].requestId, approved.saleRequestId)
    assert.equal(snapshot.salesById[approved.saleId].totalCents, approved.amountCents)
    for (const intent of demo.listDemoQrIntents(snapshot, business.id).filter(row => row.status !== 'SIMULADO_APROBADO')) {
      assert.equal(intent.saleId, null)
      assert.ok(!Object.values(snapshot.salesById).some(sale => sale.requestId === intent.saleRequestId))
    }
  }
})

test('sample records survive persistence and reload without duplication or lost edits', async () => {
  const first = await openDemo()
  const before = first.demoStore.getSnapshot()
  const catalogItem = first.listDemoCatalog(before, sampleBusinesses[0].id)[0]
  await first.demoGateway.updateCatalogItem(sampleBusinesses[0].id, catalogItem.id,
    { ...catalogItem, name: 'Customer-edited coffee', priceCents: 990000 })
  const saved = first.saved()
  const after = (await openDemo(saved)).demoStore.getSnapshot()
  const persistedShape = value => JSON.parse(JSON.stringify(value))
  for (const map of Object.keys(after)) {
    assert.deepEqual(persistedShape(after[map]), persistedShape(first.demoStore.getSnapshot()[map]), map)
  }
  const twice = await openDemo(saved)
  assert.deepEqual(twice.demoStore.getSnapshot(), after)
})

test('old default labels upgrade without replacing customer-created businesses or records', async () => {
  const demo = await openDemo()
  const snapshot = demo.demoStore.getSnapshot()
  const item = Object.values(snapshot.catalogItemsById)[0]
  const customId = 'demo-business-00000000-0000-4000-8000-00000000abcd'
  const created = { ...sampleBusinesses[0], id: customId, source: 'created', name: 'My own business', category: 'Custom' }
  const updated = await openDemo({ version: 1, createdBusinesses: [created],
    fixtureEdits: { 'walos-demo': { name: 'WALOS', category: 'Manufacturing', description: '', slogan: '' } },
    catalogItems: [{ ...item, name: 'Existing customer item' }] })
  const result = updated.demoStore.getSnapshot()
  assert.equal(result.businessesById['walos-demo'].name, 'Harbor & Finch Coffee')
  assert.equal(result.businessesById[customId].name, 'My own business')
  assert.equal(result.catalogItemsById[item.id].name, 'Existing customer item')
  assert.equal(updated.listDemoCatalog(result, 'walos-demo').length, 1)
  assert.equal(updated.listDemoSales(result, 'walos-demo').length, 0)
  const renamed = await openDemo({ version: 1, fixtureEdits: { 'walos-demo': { name: 'My custom café' } } })
  assert.equal(renamed.demoStore.getSnapshot().businessesById['walos-demo'].name, 'My custom café')
})

test('the English shell and public deployment retain local-only demo boundaries', () => {
  const topbar = readFileSync(new URL('../src/app/shell/TopBar.tsx', import.meta.url), 'utf8')
  const routing = readFileSync(new URL('../src/app/demoRouting.ts', import.meta.url), 'utf8')
  assert.ok(!topbar.includes('Mi negocio'))
  assert.match(topbar, /business\.name/)
  assert.match(routing, /MODE === 'public-demo'/)
})

test('sample purchases and QR payments remain usable and idempotent after reload', async () => {
  const first = await openDemo()
  const businessId = sampleBusinesses[0].id
  const initial = first.demoStore.getSnapshot()
  const pendingPurchase = first.listDemoPurchases(initial, businessId).find(purchase => !purchase.receipt)
  const shop = first.listDemoLocations(initial, businessId).find(location => location.isPrimary)
  const pendingQr = first.listDemoQrIntents(initial, businessId).find(intent => intent.status === 'PENDIENTE')
  const itemId = pendingQr.input.lines[0].catalogItemId
  const stockBefore = first.inventoryBalanceMilli(initial, businessId, itemId, shop.id)
  assert.equal(stockBefore, 28000)
  const receipt = await first.demoGateway.receivePurchase(businessId, pendingPurchase.id, shop.id)
  const replayedReceipt = await first.demoGateway.receivePurchase(businessId, pendingPurchase.id, shop.id)
  assert.equal(receipt.id, replayedReceipt.id)
  const approved = await first.demoGateway.simulateQrDemoApproval(businessId, pendingQr.id)
  const replayedSale = await first.demoGateway.simulateQrDemoApproval(businessId, pendingQr.id)
  assert.equal(approved.id, replayedSale.id)
  const reloaded = await openDemo(first.saved())
  const after = reloaded.demoStore.getSnapshot()
  assert.equal(reloaded.listDemoSales(after, businessId).length, 154)
  assert.equal(reloaded.inventoryBalanceMilli(after, businessId, itemId, shop.id), stockBefore + 12000 - 1000)
  assert.equal(reloaded.listDemoSales(after, sampleBusinesses[1].id).length, 123)
})

test('all generated people and records use clean names and preserve closed cash counts', async () => {
  const current = await openDemo()
  const before = current.demoStore.getSnapshot()
  assert.equal(before.profile.displayName, 'Avery Morgan')
  for (const business of sampleBusinesses) {
    const timeline = current.listDemoInventoryMovements(before, business.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const balances = new Map()
    for (const movement of timeline) {
      const key = movement.catalogItemId + ':' + movement.locationId
      balances.set(key, (balances.get(key) ?? 0) + movement.deltaMilli)
      assert.ok(balances.get(key) >= 0, key + ' cannot become negative during the month')
    }
    const generated = [
      ...current.listDemoCatalog(before, business.id),
      ...current.listDemoSales(before, business.id),
      ...current.listDemoFinancialAccounts(before, business.id),
      ...current.listDemoTeamMembers(before, business.id),
    ]
    for (const row of generated) {
      for (const field of ['name', 'displayName', 'label', 'email', 'alias', 'description', 'observations', 'notes']) {
        if (typeof row[field] === 'string') assert.doesNotMatch(row[field], /\bdemo\b/i, field)
      }
    }
  }
  const oldRecords = id => !id.includes('00000000-0000-4000-8000-') ||
    Number.parseInt(id.split('-').at(-1), 16) < 1000000
  await current.demoGateway.saveProfile({ displayName: 'Avery Morgan', email: '', avatarInitials: 'AM', contactPhone: '' })
  const prior = current.saved()
  const collections = ['catalogItems', 'purchases', 'inventoryOperations', 'sales', 'expenses',
    'cashSessions', 'teamMembers', 'teamInvitations', 'qrIntents']
  for (const collection of collections) prior[collection] = prior[collection].filter(row => oldRecords(row.id))
  prior.examplesVersion = 1
  prior.profile.displayName = 'Demo user'
  prior.fixtureEdits['walos-demo'].name = 'Harbor Coffee'
  const immutable = structuredClone(prior.cashSessions.filter(row => row.status === 'CERRADA'))
  const upgraded = await openDemo(prior)
  const after = upgraded.demoStore.getSnapshot()
  assert.equal(after.profile.displayName, 'Avery Morgan')
  assert.equal(after.businessesById['walos-demo'].name, 'Harbor & Finch Coffee')
  assert.equal(upgraded.listDemoSales(after, 'walos-demo').length, 153)
  for (const session of immutable) assert.deepEqual(after.cashSessionsById[session.id].closeSnapshot, session.closeSnapshot)
  await upgraded.demoGateway.saveProfile({ displayName: 'Avery Morgan', email: '', avatarInitials: 'AM', contactPhone: '' })
  assert.ok(Buffer.byteLength(JSON.stringify(upgraded.saved()), 'utf8') < 4 * 1024 * 1024)
})

test('clean business links retain compatibility with older bookmarks and record identifiers', async () => {
  const { businessSlug, businessIdFromSlug, recordReference, personName } = await import('../src/app/businessPaths.ts')
  assert.equal(businessSlug('walos-demo'), 'harbor-finch')
  assert.equal(businessIdFromSlug('harbor-finch'), 'walos-demo')
  assert.equal(recordReference('servicios-demo'), 'juniper-ink')
  const created = 'demo-business-11111111-1111-4111-8111-111111111111'
  assert.equal(businessIdFromSlug(businessSlug(created)), created)
  assert.doesNotMatch(recordReference('demo-sale-11111111-1111-4111-8111-111111111111'), /demo/i)
  assert.equal(personName('maya.bennett@harbor-finch.example.invalid'), 'Maya Bennett')
})
