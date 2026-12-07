import type { DemoBusiness, DemoCatalogItem, DemoPurchase, DemoSale, DemoSnapshot } from './demoStore.ts'
import type { DemoCashSession, DemoExpense } from './cashPolicy.ts'
import type { SalePayment } from './salePolicy.ts'
import { cashSessionTotals } from './cashPolicy.ts'
import { lineTotalCents } from './purchasePolicy.ts'

type Product = [name: string, price: number, cost: number, kind?: 'SERVICIO' | 'INSUMO']
const range: Product[][] = [
  [['Dockside Espresso', 350000, 120000], ['Maple Oat Latte', 550000, 210000],
    ['Almond Orange Cake', 650000, 240000], ['Brown Butter Cookie', 280000, 90000],
    ['Decaf Blend 250 g', 1450000, 720000], ['Cold Brew 330 ml', 600000, 220000],
    ['Waterfront Breakfast Roll', 750000, 290000]],
  [['Ridge Trail Pack', 6500000, 3200000], ['Stormline Rain Shell', 8500000, 4300000],
    ['Summit Wool Socks', 1200000, 500000], ['Trailhead First Aid Kit', 2600000, 1100000],
    ['Cedar Hiking Poles', 5400000, 2700000], ['Daybreak Cap', 1800000, 700000],
    ['Ridge Steel Flask', 2400000, 1000000]],
  [['Juniper Poster A3', 1800000, 600000], ['Letterpress Note Set', 2200000, 800000],
    ['Art Paper A3 - 50 sheets', 950000, 500000, 'INSUMO'],
    ['Brand Discovery Workshop', 12000000, 0, 'SERVICIO'], ['Menu Layout Design', 6500000, 0, 'SERVICIO'],
    ['Product Photography Session', 9500000, 0, 'SERVICIO'], ['Artwork Preparation', 3500000, 0, 'SERVICIO']],
]
const earlierRange: Product[][] = [
  [['Portside Flat White', 420000, 160000], ['Honey Cinnamon Bun', 480000, 170000],
    ['Lemon Ricotta Loaf', 600000, 230000], ['Dark Chocolate Brownie', 520000, 190000],
    ['Eastbank Blend 1 kg', 3800000, 1900000], ['Brew Bar Gift Tin', 2200000, 900000],
    ['Pistachio Cookie', 350000, 110000], ['Citrus Iced Tea', 410000, 130000]],
  [['Seabrook Picnic Blanket', 4200000, 2100000], ['Alpine Headlamp', 2900000, 1300000],
    ['Meridian Cooler Bag', 5800000, 2800000], ['Oak Folding Stool', 3500000, 1700000],
    ['Wayfarer Travel Pouch', 1600000, 650000], ['Cedar Compass', 1400000, 550000],
    ['Ridge Pack Raincover', 1900000, 800000], ['Firelight Camping Bowl', 1200000, 450000]],
  [['Cotton Tote Print', 2800000, 1000000], ['Desk Calendar', 1700000, 600000],
    ['Art Paper A4 - 250 sheets', 1600000, 800000, 'INSUMO'],
    ['Editorial Layout', 9800000, 0, 'SERVICIO'], ['Brand Style Guide', 14500000, 0, 'SERVICIO'],
    ['Packaging Artwork', 8500000, 0, 'SERVICIO'], ['Social Media Kit', 5600000, 0, 'SERVICIO'],
    ['Print Proof Consultation', 2600000, 0, 'SERVICIO']],
]
export const people = [
  ['Maya Bennett', 'Theo Park', 'Nora Ellis', 'Jamie Rivera'],
  ['Naomi Reed', 'Owen Brooks', 'Riley Shaw', 'Lena Quinn'],
  ['Elena Voss', 'Miles Chen', 'Sofia Hart', 'Alex Tan'],
]
const prefixes = ['HF', 'NO', 'JI']
const domains = ['harbor-finch', 'northline', 'juniper-ink']
const uuid = (number: number) => '00000000-0000-4000-8000-' + number.toString(16).padStart(12, '0')
const managed = (id: string) => /00000000-0000-4000-8000-/.test(id)
export const nameEmail = (name: string, company: number) =>
  name.toLowerCase().replaceAll(' ', '.') + '@' + domains[company] + '.example.invalid'

/** Add 90 days once. Each period has separate items so earlier stock counts stay intact. */
export function withMonthlyHistory(snapshot: DemoSnapshot, businesses: DemoBusiness[], now: Date): DemoSnapshot {
  const next = structuredClone(snapshot)
  if (next.profile.displayName === 'Demo user') {
    next.profile = { ...next.profile, displayName: 'Avery Morgan',
      email: next.profile.email || 'avery.morgan@orbit.example.invalid', avatarInitials: 'AM' }
  }
  const at = (daysAgo: number, hour: number, anchor = now) => {
    const date = new Date(anchor)
    date.setUTCDate(date.getUTCDate() - daysAgo)
    date.setUTCHours(hour, 0, 0, 0)
    return date.toISOString()
  }
  for (const [company, business] of businesses.entries()) {
    const businessId = business.id
    const shopId = 'demo-location-' + uuid((company + 1) * 1000 + 1)
    const warehouseId = 'demo-location-' + uuid((company + 1) * 1000 + 2)
    // Only extend the supplied example records, never a customer's independent company.
    if (!next.locationsById[shopId] || !next.locationsById[warehouseId]) continue
    const venueNames = [
      ['Waterfront Cafe', 'Eastbank Roastery'],
      ['Cedar Street Store', 'Northline Stockroom'],
      ['Juniper Printworks', 'Ink and Paper Store'],
    ][company]
    for (const [id, oldName, name] of [[shopId, 'Main Shop', venueNames[0]],
      [shopId, 'Studio and Print Counter', venueNames[0]], [warehouseId, 'Stockroom', venueNames[1]]]) {
      const location = next.locationsById[id]
      if (location.name === oldName) location.name = name
      if (location.address === 'Fictional sample location') {
        location.address = company === 0 ? '18 Eastbank Lane' : company === 1 ? '42 Cedar Street' : '7 Juniper Mews'
      }
    }
    const membership = next.membershipsByBusinessId[businessId]
    if (membership && !membership.jobTitle) {
      membership.jobTitle = ['Founder and roaster', 'Founder and buyer', 'Founder and creative director'][company]
    }
    const members = Object.values(next.teamMembersById).filter(row => row.businessId === businessId && managed(row.id))
    members.slice(0, 2).forEach((member, index) => {
      if (!member.displayName) member.displayName = people[company][index]
      if (/^(manager|staff)@/.test(member.email)) {
        member.email = nameEmail(people[company][index], company)
        const invitation = next.teamInvitationsById[member.sourceInvitationId]
        if (invitation) invitation.email = member.email
      }
    })
    for (const invitation of Object.values(next.teamInvitationsById)) {
      if (invitation.businessId === businessId && managed(invitation.id) && invitation.email.startsWith('new-starter@')) {
        invitation.email = nameEmail(people[company][3], company)
      }
    }
    for (const account of Object.values(next.financialAccountsById)) {
      if (account.businessId !== businessId || !managed(account.id)) continue
      if (account.label === 'Demo Wallet') account.label = 'Mercado Pago Wallet'
      if (account.institution === 'Fictional Demo Provider') {
        account.institution = account.kind === 'BANCARIA' ? ['Banco Galicia', 'Santander', 'Banco Nación'][company] : 'Mercado Pago'
      }
      if (account.alias.endsWith('.demo')) account.alias = domains[company].replaceAll('-', '') + '.pay'
      if (['Harbor Coffee', 'Northside Goods', 'Bright Studio'].includes(account.holder)) account.holder = business.name
    }
    // Upgrade the original bundled copy without changing notes entered by the user.
    const oldCopy = new Map([
      ['Sample item for exploring the complete business workflow.', 'Available at ' + business.name + '.'],
      ['Fictional demo data.', ''],
      ['Fictional data.', ''],
      ['Sample supplier. No messages or payments are sent.', 'Contact the supplier for lead times.'],
      ['Simulated QR approval. No real payment.', 'QR payment recorded.'],
      ['Sample customer sale.', 'Customer sale.'],
      ['Fictional operating expense.', 'Daily operating cost.'],
    ])
    for (const supplier of Object.values(next.suppliersById)) {
      if (supplier.businessId !== businessId || !managed(supplier.id)) continue
      if (supplier.address === 'Fictional wholesale depot') {
        supplier.address = ['14 Roastery Lane', '28 Cedar Avenue', '11 Foundry Lane'][company]
      }
      for (const promotion of supplier.promotions) {
        if (promotion.benefit === 'Sample offer: 5% off orders above ARS 150,000. Not applied automatically.') {
          promotion.benefit = '5% off orders above ARS 150,000. Apply at purchase.'
        }
      }
    }
    for (const map of [next.catalogItemsById, next.suppliersById, next.purchasesById,
      next.salesById, next.expensesById, next.financialAccountsById, next.qrIntentsById]) {
      for (const row of Object.values(map)) {
        if (row.businessId !== businessId || !managed(row.id)) continue
        for (const field of ['description', 'observations', 'notes'] as const) {
          if (field in row) {
            const record = row as unknown as Record<string, unknown>
            if (typeof record[field] === 'string') {
              record[field] = oldCopy.get(record[field]) ?? record[field]
            }
          }
        }
      }
    }
    for (const sale of Object.values(next.salesById).filter(row => row.businessId === businessId && managed(row.id))) {
      for (const payment of sale.payments) {
        if (payment.financialAccountLabelSnapshot === 'Demo Wallet') payment.financialAccountLabelSnapshot = 'Mercado Pago Wallet'
      }
    }
    for (const intent of Object.values(next.qrIntentsById).filter(row => row.businessId === businessId && managed(row.id))) {
      if (intent.input.notes === 'Sample QR simulation. No real payment.') {
        intent.input.notes = 'QR payment reference.'
      }
      for (const payment of intent.input.payments) {
        if (payment.financialAccountLabelSnapshot === 'Demo Wallet') payment.financialAccountLabelSnapshot = 'Mercado Pago Wallet'
      }
    }
    for (const period of [0, 1] as const) {
      const sequenceBase = (company + (period === 0 ? 1 : 4)) * 1000000
      const marker = 'demo-catalog-' + uuid(sequenceBase + 1)
      if (next.catalogItemsById[marker]) continue
      const firstDay = period === 0 ? 30 : 90
      const lastDay = period === 0 ? 1 : 31
      // Append before the original month, even if that month was saved on an earlier date.
      const monthItem = next.catalogItemsById['demo-catalog-' + uuid((company + 1) * 1000000 + 1)]
      const anchor = period === 1 ? new Date(monthItem.createdAt) : new Date(now)
      if (period === 1) anchor.setUTCDate(anchor.getUTCDate() + 31)
      const periodAt = (daysAgo: number, hour: number) => at(daysAgo, hour, anchor)
      const createdAt = periodAt(firstDay + 1, 8)
      let sequence = sequenceBase
      const id = (prefix: string) => prefix + uuid(++sequence)
      const items: DemoCatalogItem[] = (period === 0 ? range : earlierRange)[company].map(([name, price, cost, kind], number) => ({
        id: id('demo-catalog-'), businessId, name,
        kind: kind ?? (company === 0 ? 'ELABORADO' : 'REVENTA'),
        category: kind === 'SERVICIO' ? 'Creative services' : kind === 'INSUMO' ? 'Print materials' : business.category,
        sku: prefixes[company] + '-' + ((period === 0 ? 101 : 201) + number), unit: kind === 'SERVICIO' ? 'SERVICIO' : 'UNIDAD',
        description: name + ' from ' + business.name + '.', observations: '',
        sellable: kind !== 'INSUMO', priceCents: kind === 'INSUMO' ? null : price,
        referenceCostCents: cost, status: 'ACTIVO', createdAt, updatedAt: createdAt,
      }))
      for (const item of items) next.catalogItemsById[item.id] = item
      const physical = items.filter(item => item.kind !== 'SERVICIO')
      const sellable = items.filter(item => item.sellable)
      const suppliers = Object.values(next.suppliersById).filter(row => row.businessId === businessId)
      const bank = Object.values(next.financialAccountsById).find(row => row.businessId === businessId && row.kind === 'BANCARIA')!
      const wallet = Object.values(next.financialAccountsById).find(row => row.businessId === businessId && row.kind === 'BILLETERA')!
      const balances = new Map<string, number>()
      const stockKey = (item: string, location: string) => item + ':' + location
      const change = (item: string, location: string, delta: number) => {
        const key = stockKey(item, location), quantity = (balances.get(key) ?? 0) + delta
        if (quantity < 0) throw new Error('Monthly history would create negative inventory.')
        balances.set(key, quantity)
      }
      const accounts = (method: SalePayment['method'], amountCents: number): SalePayment => ({
        method, amountCents, financialAccountId: method === 'TRANSFERENCIA' ? bank.id
          : method === 'MERCADO_PAGO_DECLARADO' ? wallet.id : null,
        financialAccountLabelSnapshot: method === 'TRANSFERENCIA' ? bank.label
          : method === 'MERCADO_PAGO_DECLARADO' ? wallet.label : null,
      })
      const purchase = (day: number, received: boolean, quantity: number, number: number) => {
        const lines = physical.map(item => ({ id: id('demo-purchase-line-'), catalogItemId: item.id,
          description: item.name, unit: item.unit, quantityMilli: quantity, unitCostCents: item.referenceCostCents ?? 0,
          kind: 'BIEN' as const, sku: item.sku, totalCents: lineTotalCents(quantity, item.referenceCostCents ?? 0) }))
        const row: DemoPurchase = { id: id('demo-purchase-'), requestId: id('demo-request-'), businessId,
          purchasedOn: periodAt(day, 7).slice(0, 10), supplierId: suppliers[number % suppliers.length]?.id ?? null,
          supplierNameSnapshot: suppliers[number % suppliers.length]?.name ?? '',
          reference: prefixes[company] + '-PO-' + periodAt(day, 7).slice(0, 10).replaceAll('-', '') + '-' + number,
          notes: received ? 'Delivery checked and received.' : 'Next replenishment awaiting delivery.',
          lines, totalCents: lines.reduce((sum, line) => sum + line.totalCents, 0), createdAt: periodAt(day, 7),
          receipt: received ? { id: id('demo-receipt-'), locationId: shopId, createdAt: periodAt(day, 7),
            movements: lines.map(line => ({ id: id('demo-stock-'), purchaseLineId: line.id,
              catalogItemId: line.catalogItemId, unit: line.unit, quantityMilli: line.quantityMilli })) } : null }
        next.purchasesById[row.id] = row
        if (received) for (const item of physical) change(item.id, shopId, quantity)
      }
      const newSessions: DemoCashSession[] = []
      const customers = ['Leah Morris', 'Elliot Ward', 'Jules Bennett', 'Cameron Lee', 'Blake Foster', 'Emery West']
      for (let day = firstDay; day >= lastDay; day--) {
        if ((firstDay - day) % 7 === 0) purchase(day, true, day === firstDay ? 160000 : 45000, firstDay + 1 - day)
        const hasPriorSession = Object.values(next.cashSessionsById).some(row =>
          row.businessId === businessId && row.locationId === shopId && row.openedAt.slice(0, 10) === periodAt(day, 8).slice(0, 10))
        const session: DemoCashSession | null = hasPriorSession ? null : {
          id: id('demo-cash-session-'), openRequestId: id('demo-cash-open-'), closeRequestId: null,
          businessId, locationId: shopId, openingCashCents: [2500000, 4000000, 3000000][company],
          openedAt: periodAt(day, 8), openedBy: 'demo-user', status: 'ABIERTA', closeSnapshot: null,
        }
        if (session) { next.cashSessionsById[session.id] = session; newSessions.push(session) }
        if (day % 7 === 0) {
          const item = physical[0]
          const operationId = id('demo-inventory-op-')
          next.inventoryOperationsById[operationId] = { id: operationId, requestId: id('demo-inventory-request-'),
            businessId, kind: 'TRANSFER', catalogItemId: item.id, itemNameSnapshot: item.name, unit: item.unit,
            sourceLocationId: shopId, destinationLocationId: warehouseId, quantityMilli: 5000,
            reason: 'Reserve stock moved to storage.', createdAt: periodAt(day, 9) }
          change(item.id, shopId, -5000); change(item.id, warehouseId, 5000)
        }
        for (let number = 0; number < [5, 4, 3][company]; number++) {
          const selected = [sellable[(day + number) % sellable.length], sellable[(day + number + 2) % sellable.length]]
          if (period === 1 && number % 2 === 1) selected.pop()
          const lines = selected.map(item => {
            const quantity = item.kind === 'SERVICIO' ? 1000 : ((day + number) % 3 + 1) * 1000
            if (item.kind !== 'SERVICIO') change(item.id, shopId, -quantity)
            return { id: id('demo-sale-line-'), catalogItemId: item.id, name: item.name, sku: item.sku,
              unit: item.unit, kind: item.kind === 'SERVICIO' ? 'SERVICIO' as const : 'BIEN' as const,
              quantityMilli: quantity, unitPriceCents: item.priceCents!,
              lineTotalCents: lineTotalCents(quantity, item.priceCents!) }
          })
          const total = lines.reduce((sum, line) => sum + line.lineTotalCents, 0)
          const method = (day + number) % 4
          const cash = session && method < 2 ? Math.floor(total / (method === 0 ? 1 : 2)) : 0
          const payments = cash === total ? [accounts('EFECTIVO', total)]
            : cash ? [accounts('EFECTIVO', cash), accounts('TRANSFERENCIA', total - cash)]
            : [accounts(method === 3 ? 'MERCADO_PAGO_DECLARADO' : 'TRANSFERENCIA', total)]
          const sale: DemoSale = { id: id('demo-sale-'), requestId: id('demo-sale-request-'), businessId,
            locationId: shopId, lines, subtotalCents: total, discountCents: 0, totalCents: total, payments,
            notes: customers[(day + number) % customers.length] + (company === 2 ? ' - creative project' : ' - counter sale'),
            createdAt: periodAt(day, 10 + number), status: 'REGISTRADA_DEMO', cashSessionId: cash ? session!.id : null }
          next.salesById[sale.id] = sale
          if (payments[0].method === 'MERCADO_PAGO_DECLARADO') {
            const intentId = id('demo-qr-intent-')
            next.qrIntentsById[intentId] = { id: intentId, requestId: id('demo-qr-request-'),
              saleRequestId: sale.requestId, businessId,
              input: { locationId: shopId, lines: lines.map(line => ({ catalogItemId: line.catalogItemId,
                quantityMilli: line.quantityMilli, unitPriceCents: line.unitPriceCents })),
                discountCents: 0, payments, notes: 'QR checkout saved locally.' },
              amountCents: total, status: 'SIMULADO_APROBADO', saleId: sale.id,
              createdAt: sale.createdAt, updatedAt: sale.createdAt }
          }
        }
        for (let number = 0; number < 2; number++) {
          const cash = !!session && number === 0
          const expense: DemoExpense = { id: id('demo-expense-'), requestId: id('demo-expense-request-'), businessId,
            paidOn: periodAt(day, 16).slice(0, 10), locationId: shopId, category: number ? 'INSUMOS' : 'TRANSPORTE',
            description: number ? ['Cleaning and counter supplies', 'Packaging and store supplies', 'Print finishing materials'][company]
              : ['Morning courier collection', 'Local stock delivery', 'Client print delivery'][company],
            amountCents: 180000 + ((day + number) % 5) * 45000,
            paymentMethod: cash ? 'EFECTIVO' : 'TRANSFERENCIA', financialAccountId: cash ? null : bank.id,
            financialAccountLabelSnapshot: cash ? null : bank.label, notes: '',
            cashSessionId: cash ? session!.id : null, createdAt: periodAt(day, 16 + number) }
          next.expensesById[expense.id] = expense
        }
        if (day % 7 === 0) {
          const item = physical[1], current = balances.get(stockKey(item.id, shopId)) ?? 0
          const operationId = id('demo-inventory-op-')
          next.inventoryOperationsById[operationId] = { id: operationId, requestId: id('demo-inventory-request-'),
            businessId, kind: 'COUNT', catalogItemId: item.id, itemNameSnapshot: item.name, unit: item.unit,
            locationId: shopId, countedMilli: current - 1000, deltaMilli: -1000,
            reason: 'One damaged item removed after the weekly stock count.', createdAt: periodAt(day, 18) }
          change(item.id, shopId, -1000)
        }
      }
      if (period === 0) purchase(0, false, 30000, 32)
      for (const session of newSessions) {
        const totals = cashSessionTotals(session, Object.values(next.salesById), Object.values(next.expensesById))
        session.status = 'CERRADA'
        session.closeRequestId = id('demo-cash-close-')
        session.closeSnapshot = { ...totals, openingCashCents: session.openingCashCents,
          expectedCashCents: totals.expectedCashCents, countedCashCents: totals.expectedCashCents, differenceCents: 0,
          closedBy: 'demo-user', closedAt: session.openedAt.slice(0, 10) + 'T19:00:00.000Z',
          notes: 'End-of-day cash count reconciled.' }
      }
      if (period === 1) continue
      const memberId = id('demo-team-'), invitationId = id('demo-invite-')
      next.teamMembersById[memberId] = { id: memberId, businessId, displayName: people[company][2],
        email: nameEmail(people[company][2], company), role: 'TRABAJADOR', status: 'ACTIVA',
        joinedAt: at(30, 8), sourceInvitationId: invitationId }
      next.teamInvitationsById[invitationId] = { id: invitationId, businessId,
        email: nameEmail(people[company][2], company), role: 'TRABAJADOR', status: 'ACEPTADA',
        createdAt, expiresAt: at(24, 8), memberId }
    }
  }
  return next
}

