// ตรวจกติกาตัดแพ็กเกจ (เงินของลูกค้า): npm run check
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
try {
  const { redeem, percentOff } = await server.ssrLoadModule('/src/lib/package.ts')
  const item = (id, price, duration, serviceId = 'thai', addons) => ({ id, serviceId, duration, price, start: 600, staffId: null, bedId: null, isRequest: false, addons })
  const order = {
    id: 'o', date: '2026-12-12', status: 'completed', payments: [], tip: 0,
    guests: [
      { id: 'g1', name: 'a', customerId: 'c1', items: [item('i1', 40000, 60, 'thai', [{ price: 3000 }]), item('i2', 70000, 120)] },
      { id: 'g2', name: 'b', customerId: 'c2', items: [item('i3', 40000, 60)] },
    ],
  }
  const pkg = (id, kind, left, extra) => ({ id, customerId: 'c1', name: id, kind, total: left, left, expiresAt: '2027-01-01', ...extra })
  const run = (p, ...ids) => redeem(order, [p], ids.map((itemId) => ({ packageId: p.id, itemId }))).map((r) => [r.amount, r.cut])

  assert.deepEqual(run(pkg('t', 'times', 1), 'i1', 'i2'), [[40000, 1]], 'ครั้ง: ไม่รวมบริการเสริม และตัดไม่เกินสิทธิ์')
  assert.deepEqual(run(pkg('h', 'hours', 150), 'i1', 'i2'), [[40000, 60]], 'ชั่วโมง: นาทีไม่พอ = ไม่ตัด')
  assert.deepEqual(run(pkg('m', 'cash', 50000), 'i1', 'i2'), [[43000, 43000], [7000, 7000]], 'เงิน: ตัดเท่าที่เหลือ รวมบริการเสริม')
  assert.deepEqual(run(pkg('t', 'times', 5), 'i1', 'i1', 'i3'), [[40000, 1]], 'รายการเดียวตัดครั้งเดียว และใช้แทนคนอื่นไม่ได้')
  assert.deepEqual(run(pkg('x', 'times', 5, { expiresAt: '2026-12-11' }), 'i1'), [], 'หมดอายุ')
  assert.deepEqual(run(pkg('s', 'times', 5, { serviceIds: ['foot'] }), 'i1'), [], 'นอกขอบเขตบริการ')
  assert.equal(percentOff(pkg('p', 'percent', 3, { total: 10 }), order), 11300, 'ส่วนลด %: เฉพาะรายการของเจ้าของ')
  console.log('package rules ok')
} finally {
  await server.close()
}
