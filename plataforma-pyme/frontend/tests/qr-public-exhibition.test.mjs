import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const pos = read('../src/features/sales/RealPosCheckout.tsx')
const qr = read('../src/features/payments/RealQrIntentPage.tsx')
const connections = read('../src/features/payments/RealPaymentConnectionsPage.tsx')
const history = read('../src/features/payments/RealQrHistoryPage.tsx')
const docker = read('../../Dockerfile.public')

test('QR público tiene etiqueta inequívoca NO PAGABLE y botón para exhibir', () => {
  assert.match(pos, /Display QR · NOT PAYABLE/)
  assert.match(pos, /Generate display QR/i)
  assert.match(qr, /EXHIBITION · NOT PAYABLE/)
  assert.match(qr, /cannot accept payments/)
  assert.match(qr, /does not generate orders/i)
  assert.match(history, /QR Exhibitions/)
  assert.match(history, /Non-payable QR reference/)
})

test('La ruta pública no consulta ni exige conexión con Mercado Pago', () => {
  assert.match(pos, /if \(EXHIBITION_UI\) return/)
  assert.match(qr, /EXHIBITION_UI \? Promise\.resolve\(null\) : officialApi\.connection\(\)/)
  assert.match(qr, /EXHIBITION_UI \? Promise\.resolve\(null\) : officialApi\.sharedConnection\(\)/)
  assert.match(connections, /EXHIBITION_UI \? Promise\.resolve\(null\) : official\.connection\(\)/)
  assert.match(connections, /No linked account or cash register/)
})

test('El build público tiene exhibición encendida y laboratorios apagados', () => {
  assert.match(docker, /VITE_PYME_QR_EXHIBITION=1/)
  assert.match(docker, /VITE_PYME_ENABLE_QR_DEMO_LAB=0/)
  assert.match(docker, /VITE_PYME_ENABLE_QR_FINALIZATION_QA=0/)
})
