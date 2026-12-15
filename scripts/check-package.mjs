// ตรวจกติกาตัดแพ็กเกจ/วอเชอร์ (เงินของลูกค้า): npm run check
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
try {
  const { redeem, percentOff, findVoucher, issueVouchers } = await server.ssrLoadModule('/src/lib/package.ts')
  const item = (id, price, duration, serviceId = 'thai', addons) => ({ id, serviceId, duration, price, start: 600, staffId: null, bedId: null, isRequest: false, addons })
  const order = {
    id: 'o', date: '2026-12-12', status: 'completed', payments: [], tip: 0,
    guests: [
      { id: 'g1', name: 'a', customerId: 'c1', items: [item('i1', 40000, 60, 'thai', [{ price: 3000 }]), item('i2', 70000, 120)] },
      { id: 'g2', name: 'b', customerId: 'c2', items: [item('i3', 40000, 60)] },
    ],
  }
  const pkg = (id, kind, left, extra) => ({ id, customerId: 'c1', name: id, kind, total: left, left, expiresAt: '2027-01-01', ...extra })
  const run = (p, ...ids) => redeem(order, [p], ids.map((itemId) => ({ walletId: p.id, itemId }))).map((r) => [r.amount, r.cut])

  assert.deepEqual(run(pkg('t', 'times', 1), 'i1', 'i2'), [[40000, 1]], 'ครั้ง: ไม่รวมบริการเสริม และตัดไม่เกินสิทธิ์')
  assert.deepEqual(run(pkg('h', 'hours', 150), 'i1', 'i2'), [[40000, 60]], 'ชั่วโมง: นาทีไม่พอ = ไม่ตัด')
  assert.deepEqual(run(pkg('m', 'cash', 50000), 'i1', 'i2'), [[43000, 43000], [7000, 7000]], 'เงิน: ตัดเท่าที่เหลือ รวมบริการเสริม')
  assert.deepEqual(run(pkg('t', 'times', 5), 'i1', 'i1', 'i3'), [[40000, 1]], 'รายการเดียวตัดครั้งเดียว และใช้แทนคนอื่นไม่ได้')
  assert.deepEqual(run(pkg('x', 'times', 5, { expiresAt: '2026-12-11' }), 'i1'), [], 'หมดอายุ')
  assert.deepEqual(run(pkg('s', 'times', 5, { serviceIds: ['foot'] }), 'i1'), [], 'นอกขอบเขตบริการ')
  assert.equal(percentOff(pkg('p', 'percent', 3, { total: 10 }), order), 11300, 'ส่วนลด %: เฉพาะรายการของเจ้าของ')

  // วอเชอร์
  const campaign = (extra) => ({ id: 'vc', name: 'v', prefix: 'GIFT', purpose: 'sale', kind: 'cash', value: 50000, services: { mode: 'all', ids: [] }, products: { mode: 'all', ids: [] }, active: true, ...extra })
  const issue = (c, from = '2026-12-01', to = '2026-12-31') => issueVouchers(c, 1, new Set(), from, to)[0]
  const bill = { ...order, products: [{ id: 'l1', productId: 'pr1', name: 'x', qty: 2, price: 4000 }] }
  const spend = (v, o, ...ids) => redeem(o, [v], ids.map((itemId) => ({ walletId: v.id, itemId }))).map((r) => [r.amount, r.cut])
  const cash = issue(campaign())
  assert.match(cash.code, /^GIFT[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(new Set(issueVouchers(campaign(), 500, new Set(), 'a', 'b').map((v) => v.code)).size, 500, 'โค้ดไม่ซ้ำ')
  assert.deepEqual(spend(cash, bill, 'i3', 'pr1'), [[40000, 40000], [8000, 8000]], 'วอเชอร์ใช้ได้ทุกคนในบิล รวมสินค้า')
  assert.deepEqual(spend(cash, bill, 'i2', 'i3'), [[50000, 50000]], 'ตัดไม่เกินยอดคงเหลือ')
  assert.deepEqual(spend(issue(campaign({ kind: 'times', value: 1 })), bill, 'pr1', 'i3', 'i1'), [[40000, 1]], 'นับครั้ง: ไม่รวมสินค้า ตัดไม่เกินสิทธิ์')
  assert.equal(percentOff(issue(campaign({ kind: 'percent', value: 10, services: { mode: 'none', ids: [] } })), bill), 800, '% เฉพาะรายการในขอบเขต')
  assert.equal(redeem(bill, [issue(campaign({ purpose: 'giveaway' }))], [{ walletId: cash.id, itemId: 'i1' }]).length, 0)
  const free = issue(campaign({ purpose: 'giveaway' }))
  assert.equal(redeem(bill, [free], [{ walletId: free.id, itemId: 'i1' }])[0].free, true, 'โค้ดแจกติดธง free ไว้ทำรายงาน')

  const find = (input, v, c = campaign(), o = bill) => findVoucher(input, [v], [c], o, o.date)
  assert.equal(find(` ${cash.code.toLowerCase()} `, cash).id, cash.id, 'พิมพ์เล็ก/มีช่องว่างได้')
  assert.equal(typeof find('GIFTNOPE', cash), 'string')
  assert.equal(typeof find(cash.code, cash, campaign({ active: false })), 'string', 'แคมเปญปิด')
  assert.equal(typeof find(cash.code, { ...cash, left: 0 }), 'string', 'ใช้หมด')
  assert.equal(typeof find(cash.code, { ...cash, expiresAt: '2026-12-11' }), 'string', 'หมดอายุ')
  assert.equal(typeof find(cash.code, { ...cash, startsAt: '2026-12-13' }), 'string', 'ยังไม่เริ่ม')
  assert.equal(typeof find(cash.code, { ...cash, serviceIds: [], productIds: [] }), 'string', 'ไม่มีรายการในขอบเขต')
  console.log('package + voucher rules ok')
} finally {
  await server.close()
}
