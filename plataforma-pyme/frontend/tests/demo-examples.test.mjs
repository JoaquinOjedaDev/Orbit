import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sampleBusinesses } from '../src/data/demo/demoExamples.ts'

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
    ['Harbor Coffee', 'Northside Goods', 'Bright Studio'])
  for (const business of sampleBusinesses) {
    assert.equal(demo.listDemoLocations(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoCatalog(snapshot, business.id).length, 5)
    assert.equal(demo.listDemoSuppliers(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoPurchases(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoSales(snapshot, business.id).length, 3)
    assert.equal(demo.listDemoExpenses(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoCashSessions(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoFinancialAccounts(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoTeamMembers(snapshot, business.id).length, 2)
    assert.equal(demo.listDemoQrIntents(snapshot, business.id).length, 3)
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
    const closed = demo.listDemoCashSessions(snapshot, business.id).find(session => session.status === 'CERRADA')
    assert.equal(closed.closeSnapshot.differenceCents, 0)
    assert.equal(closed.closeSnapshot.expectedCashCents,
      closed.openingCashCents + closed.closeSnapshot.cashSalesCents - closed.closeSnapshot.cashExpensesCents)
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
  assert.equal(result.businessesById['walos-demo'].name, 'Harbor Coffee')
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
  assert.equal(reloaded.listDemoSales(after, businessId).length, 4)
  assert.equal(reloaded.inventoryBalanceMilli(after, businessId, itemId, shop.id), stockBefore + 12000 - 1000)
  assert.equal(reloaded.listDemoSales(after, sampleBusinesses[1].id).length, 3)
})


