import type { DemoBusiness, DemoCatalogItem, DemoPurchase, DemoSale, DemoSnapshot } from './demoStore.ts'
import type { DemoCashSession, DemoExpense } from './cashPolicy.ts'
import type { SaleInput, SalePayment } from './salePolicy.ts'
import { lineTotalCents } from './purchasePolicy.ts'
import { withMonthlyHistory } from './monthlyHistory.ts'

// Keep these IDs stable so existing browser data and bookmarks remain usable.
export const sampleBusinesses: DemoBusiness[] = [
  { id: 'walos-demo', name: 'Harbor & Finch Coffee', category: 'Coffee roasting and café', kind: 'PRODUCTOS',
    description: 'A fictional neighborhood café selling roasted coffee, pastries, and brewing supplies.',
    slogan: 'Good coffee, every day.', taxId: '', initials: 'HF', accent: 'mint', source: 'fixture',
    founderUserId: 'demo-user', administrativeOwnerUserId: 'demo-user' },
  { id: 'comercio-demo', name: 'Northline Outfitters', category: 'Home and outdoor retail', kind: 'PRODUCTOS',
    description: 'A fictional independent shop with everyday homewares and outdoor essentials.',
    slogan: 'Useful things, thoughtfully chosen.', taxId: '', initials: 'NO', accent: 'blue', source: 'fixture',
    founderUserId: 'demo-user', administrativeOwnerUserId: 'demo-user' },
  { id: 'servicios-demo', name: 'Juniper & Ink', category: 'Design and print services', kind: 'MIXTO',
    description: 'A fictional creative studio combining design services with printed products.',
    slogan: 'From first idea to finished print.', taxId: '', initials: 'JI', accent: 'violet', source: 'fixture',
    founderUserId: 'demo-user', administrativeOwnerUserId: 'demo-user' },
]

export const previousSampleNames: Record<string, string[]> = {
  'walos-demo': ['WALOS', 'Harbor Coffee'],
  'comercio-demo': ['Sample Retail Business', 'Northside Goods'],
  'servicios-demo': ['Sample Services Business', 'Bright Studio'],
}

type Product = [name: string, priceCents: number, costCents: number, kind?: 'SERVICIO' | 'INSUMO']
const products: Product[][] = [
  [['House Blend 250 g', 1250000, 650000], ['Single Origin 250 g', 1550000, 800000],
    ['Butter Croissant', 350000, 150000], ['Ceramic Coffee Mug', 950000, 400000],
    ['Paper Filters - 100 pack', 600000, 250000]],
  [['Insulated Bottle', 2400000, 1300000], ['Canvas Tote', 1200000, 500000],
    ['Trail Notebook', 850000, 350000], ['LED Lantern', 3200000, 1800000],
    ['Enamel Camping Cup', 1050000, 450000]],
  [['Business Cards - 100 pack', 1800000, 700000], ['Art Print A4', 1400000, 500000],
    ['Print Paper - 100 sheets', 650000, 300000, 'INSUMO'],
    ['Logo Design Session', 7500000, 0, 'SERVICIO'], ['Print Consultation', 2500000, 0, 'SERVICIO']],
]
const supplierNames = [
  ['Summit Coffee Supply', 'Morning Bakehouse'],
  ['Fieldwork Wholesale', 'Everyday Supply Co.'],
  ['Paper Mill Supply', 'Colorworks Materials'],
]
const maps = ['locationsById', 'catalogItemsById', 'suppliersById', 'purchasesById',
  'inventoryOperationsById', 'salesById', 'expensesById', 'cashSessionsById',
  'financialAccountsById', 'teamInvitationsById', 'teamMembersById', 'qrIntentsById'] as const

/** Seed only untouched sample businesses. Existing records are never replaced. */
function withStarterRecords(snapshot: DemoSnapshot, now: Date): DemoSnapshot {
  const empty = sampleBusinesses.filter(business => !maps.some(key =>
    Object.values(snapshot[key]).some(record => record.businessId === business.id)))
  if (!empty.length) return snapshot
  const next = structuredClone(snapshot)
  const at = (daysAgo: number, hour: number) => {
    const date = new Date(now)
    date.setUTCDate(date.getUTCDate() - daysAgo)
    date.setUTCHours(hour, 0, 0, 0)
    return date.toISOString()
  }
  for (const business of empty) {
    const index = sampleBusinesses.findIndex(item => item.id === business.id)
    let sequence = (index + 1) * 1000
    const id = (prefix: string) => prefix + '00000000-0000-4000-8000-' + (++sequence).toString(16).padStart(12, '0')
    const businessId = business.id
    const createdAt = at(6, 9)
    const shopId = id('demo-location-'), warehouseId = id('demo-location-')
    for (const [locationId, name, kind, canSell, isPrimary] of [
      [shopId, index === 2 ? 'Studio and Print Counter' : 'Main Shop', 'LOCAL', true, true],
      [warehouseId, 'Stockroom', 'DEPOSITO', false, false],
    ] as const) {
      next.locationsById[locationId] = { id: locationId, businessId, name, kind,
        address: 'Fictional sample location', mapUrl: '', canSell, canStore: true, isPrimary, status: 'ACTIVA' }
    }
    const items: DemoCatalogItem[] = products[index].map(([name, priceCents, cost, kind], number) => ({
      id: id('demo-catalog-'), businessId, name, kind: kind ?? (index === 0 ? 'ELABORADO' : 'REVENTA'),
      category: kind === 'SERVICIO' ? 'Creative services' : kind === 'INSUMO' ? 'Materials' : business.category,
      sku: ['HC', 'NG', 'BS'][index] + '-' + String(number + 1).padStart(3, '0'),
      unit: kind === 'SERVICIO' ? 'SERVICIO' : 'UNIDAD', description: 'Sample item for exploring the complete business workflow.',
      observations: 'Fictional demo data.', sellable: kind !== 'INSUMO', priceCents: kind === 'INSUMO' ? null : priceCents,
      referenceCostCents: cost, status: 'ACTIVO', createdAt, updatedAt: createdAt,
    }))
    for (const item of items) next.catalogItemsById[item.id] = item
    const suppliers = supplierNames[index].map((name, number) => ({
      id: id('demo-supplier-'), businessId, name, offerings: number ? 'Packaging and operating supplies' : business.category,
      contactPerson: number ? 'Taylor Reed' : 'Jordan Ellis', phone: '', whatsapp: '',
      email: 'orders@' + ['summit', 'fieldwork', 'papermill'][index] + (number ? '-supplies' : '') + '.example.invalid',
      address: 'Fictional wholesale depot', mapsUrl: '', website: '', instagram: '',
      paymentMethods: ['TRANSFERENCIA', 'EFECTIVO'] as ('TRANSFERENCIA' | 'EFECTIVO')[],
      promotions: [{ id: id('demo-promo-'), days: [1, 3], paymentMethod: 'TRANSFERENCIA' as const,
        benefit: 'Sample offer: 5% off orders above ARS 150,000. Not applied automatically.' }],
      notes: 'Sample supplier. No messages or payments are sent.', status: 'ACTIVO' as const, createdAt, updatedAt: createdAt,
    }))
    for (const supplier of suppliers) next.suppliersById[supplier.id] = supplier
    const bankId = id('demo-financial-account-'), walletId = id('demo-financial-account-')
    for (const [accountId, label, kind, channel, alias] of [
      [bankId, 'Operating Account', 'BANCARIA', 'TRANSFERENCIA', ['harbor.demo', 'northside.demo', 'bright.demo'][index]],
      [walletId, 'Demo Wallet', 'BILLETERA', 'MERCADO_PAGO_DECLARADO', ['harbor.wallet', 'northside.wallet', 'bright.wallet'][index]],
    ] as const) {
      next.financialAccountsById[accountId] = { id: accountId, businessId, label, kind, channel,
        institution: 'Fictional Demo Provider', holder: business.name, alias, identifier: '',
        notes: 'Reference only. Not connected to a real financial account.', status: 'ACTIVA',
        isPrimary: accountId === bankId, createdAt, updatedAt: createdAt }
    }
    const physical = items.filter(item => item.kind !== 'SERVICIO')
    const makePurchase = (received: boolean): DemoPurchase => {
      const purchaseId = id('demo-purchase-')
      const lines = physical.slice(0, received ? physical.length : 2).map(item => ({
        id: id('demo-purchase-line-'), catalogItemId: item.id, description: item.name, unit: item.unit,
        quantityMilli: received ? 40000 : 12000, unitCostCents: item.referenceCostCents ?? 0,
        kind: 'BIEN' as const, sku: item.sku,
        totalCents: lineTotalCents(received ? 40000 : 12000, item.referenceCostCents ?? 0),
      }))
      return { id: purchaseId, requestId: id('demo-request-'), businessId,
        purchasedOn: at(received ? 5 : 0, 9).slice(0, 10), supplierId: suppliers[0].id,
        supplierNameSnapshot: suppliers[0].name, reference: received ? 'PO-1001' : 'PO-1002',
        notes: received ? 'Received and checked against the delivery note.' : 'Awaiting the next delivery. Stock has not been added.',
        lines, totalCents: lines.reduce((sum, line) => sum + line.totalCents, 0), createdAt: at(received ? 5 : 0, 9),
        receipt: received ? { id: id('demo-receipt-'), locationId: shopId, createdAt: at(5, 10),
          movements: lines.map(line => ({ id: id('demo-stock-'), purchaseLineId: line.id,
            catalogItemId: line.catalogItemId, unit: line.unit, quantityMilli: line.quantityMilli })) } : null }
    }
    for (const purchase of [makePurchase(true), makePurchase(false)]) next.purchasesById[purchase.id] = purchase
    const transferId = id('demo-inventory-op-')
    next.inventoryOperationsById[transferId] = { id: transferId, requestId: id('demo-inventory-request-'),
      businessId, kind: 'TRANSFER', catalogItemId: physical[0].id, itemNameSnapshot: physical[0].name, unit: physical[0].unit,
      sourceLocationId: shopId, destinationLocationId: warehouseId, quantityMilli: 10000,
      reason: 'Move reserve stock to the stockroom.', createdAt: at(4, 11) }
    const countId = id('demo-inventory-op-')
    next.inventoryOperationsById[countId] = { id: countId, requestId: id('demo-inventory-request-'),
      businessId, kind: 'COUNT', catalogItemId: physical[1].id, itemNameSnapshot: physical[1].name, unit: physical[1].unit,
      locationId: shopId, countedMilli: 39000, deltaMilli: -1000,
      reason: 'One damaged item removed during the stock count.', createdAt: at(3, 12) }

    const makeSession = (daysAgo: number): DemoCashSession => ({ id: id('demo-cash-session-'),
      openRequestId: id('demo-cash-open-'), closeRequestId: null, businessId, locationId: shopId,
      openingCashCents: 2000000, openedAt: at(daysAgo, 8), openedBy: 'demo-user', status: 'ABIERTA', closeSnapshot: null })
    const yesterday = makeSession(1), today = makeSession(0)
    const sale = (selected: DemoCatalogItem[], daysAgo: number, payments: 'cash' | 'split' | 'wallet'): DemoSale => {
      const lines = selected.map(item => ({ id: id('demo-sale-line-'), catalogItemId: item.id,
        name: item.name, sku: item.sku, unit: item.unit, kind: item.kind === 'SERVICIO' ? 'SERVICIO' as const : 'BIEN' as const,
        quantityMilli: 1000, unitPriceCents: item.priceCents!, lineTotalCents: item.priceCents! }))
      const totalCents = lines.reduce((sum, line) => sum + line.lineTotalCents, 0)
      const cash = Math.floor(totalCents / 2)
      const paid: SalePayment[] = payments === 'cash' ? [{ method: 'EFECTIVO', amountCents: totalCents,
        financialAccountId: null, financialAccountLabelSnapshot: null }]
        : payments === 'wallet' ? [{ method: 'MERCADO_PAGO_DECLARADO', amountCents: totalCents,
          financialAccountId: walletId, financialAccountLabelSnapshot: 'Demo Wallet' }]
        : [{ method: 'EFECTIVO', amountCents: cash, financialAccountId: null, financialAccountLabelSnapshot: null },
          { method: 'TRANSFERENCIA', amountCents: totalCents - cash,
          financialAccountId: bankId, financialAccountLabelSnapshot: 'Operating Account' }]
      return { id: id('demo-sale-'), requestId: id('demo-sale-request-'), businessId, locationId: shopId,
        lines, subtotalCents: totalCents, discountCents: 0, totalCents, payments: paid,
        notes: payments === 'wallet' ? 'Simulated QR approval. No real payment.' : 'Sample customer sale.',
        createdAt: at(daysAgo, payments === 'wallet' ? 12 : 11), status: 'REGISTRADA_DEMO',
        cashSessionId: payments === 'wallet' ? null : daysAgo ? yesterday.id : today.id }
    }
    const priorSale = sale([physical[0]], 1, 'cash')
    const currentSale = sale(index === 2 ? [physical[1], items[3]] : [physical[1], physical[2]], 0, 'split')
    const qrSale = sale([physical[0]], 0, 'wallet')
    for (const entry of [priorSale, currentSale, qrSale]) next.salesById[entry.id] = entry
    const expense = (daysAgo: number): DemoExpense => ({ id: id('demo-expense-'),
      requestId: id('demo-expense-request-'), businessId, paidOn: at(daysAgo, 13).slice(0, 10),
      locationId: shopId, category: daysAgo ? 'TRANSPORTE' : 'INSUMOS',
      description: daysAgo ? 'Local delivery fee' : 'Daily cleaning supplies', amountCents: 150000,
      paymentMethod: 'EFECTIVO', financialAccountId: null, financialAccountLabelSnapshot: null,
      notes: 'Fictional operating expense.', cashSessionId: daysAgo ? yesterday.id : today.id, createdAt: at(daysAgo, 13) })
    const oldExpense = expense(1), newExpense = expense(0)
    for (const entry of [oldExpense, newExpense]) next.expensesById[entry.id] = entry
    const expected = yesterday.openingCashCents + priorSale.totalCents - oldExpense.amountCents
    yesterday.status = 'CERRADA'
    yesterday.closeRequestId = id('demo-cash-close-')
    yesterday.closeSnapshot = { expectedCashCents: expected, countedCashCents: expected, differenceCents: 0,
      openingCashCents: yesterday.openingCashCents, cashSalesCents: priorSale.totalCents,
      cashExpensesCents: oldExpense.amountCents, saleIds: [priorSale.id], expenseIds: [oldExpense.id],
      closedBy: 'demo-user', closedAt: at(1, 19), notes: 'Cash count matches the recorded activity.' }
    next.cashSessionsById[yesterday.id] = yesterday
    next.cashSessionsById[today.id] = today

    for (const [role, name] of [['ENCARGADO', 'manager'], ['TRABAJADOR', 'staff']] as const) {
      const invitationId = id('demo-invite-'), memberId = id('demo-team-')
      const email = name + '@' + ['harbor', 'northside', 'bright'][index] + '.example.invalid'
      next.teamInvitationsById[invitationId] = { id: invitationId, businessId, email, role, status: 'ACEPTADA',
        createdAt, expiresAt: at(-1, 9), memberId }
      next.teamMembersById[memberId] = { id: memberId, businessId, email, role, status: 'ACTIVA',
        joinedAt: at(5, 9), sourceInvitationId: invitationId }
    }
    const pendingId = id('demo-invite-')
    next.teamInvitationsById[pendingId] = { id: pendingId, businessId,
      email: 'new-starter@' + ['harbor', 'northside', 'bright'][index] + '.example.invalid',
      role: 'TRABAJADOR', status: 'PENDIENTE', createdAt: at(0, 8), expiresAt: at(-7, 8) }

    for (const status of ['SIMULADO_APROBADO', 'CANCELADO', 'PENDIENTE'] as const) {
      const intentId = id('demo-qr-intent-')
      const input: SaleInput = { locationId: shopId, lines: [{ catalogItemId: physical[0].id,
        quantityMilli: 1000, unitPriceCents: physical[0].priceCents! }], discountCents: 0,
        payments: [{ method: 'MERCADO_PAGO_DECLARADO', amountCents: physical[0].priceCents!,
          financialAccountId: walletId, financialAccountLabelSnapshot: 'Demo Wallet' }],
        notes: 'Sample QR simulation. No real payment.' }
      next.qrIntentsById[intentId] = { id: intentId, requestId: id('demo-qr-request-'),
        saleRequestId: status === 'SIMULADO_APROBADO' ? qrSale.requestId : id('demo-sale-request-'),
        businessId, input, amountCents: physical[0].priceCents!, status,
        saleId: status === 'SIMULADO_APROBADO' ? qrSale.id : null, createdAt: at(0, 12), updatedAt: at(0, 12) }
    }
  }
  return next
}

export function withDemoExamples(snapshot: DemoSnapshot, now = new Date()): DemoSnapshot {
  return withMonthlyHistory(withStarterRecords(snapshot, now), sampleBusinesses, now)
}

