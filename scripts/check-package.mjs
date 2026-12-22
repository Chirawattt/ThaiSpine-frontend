// ตรวจกติกาเงิน: ตัดแพ็กเกจ/วอเชอร์ (ของลูกค้า) และค่ามือหมอ: npm run check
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

  // ค่ามือหมอ: ประกันมือ + ค่ารีเควส + วันทำงาน/บริการที่ทำได้
  const { wageDays, rateOf, rateKey } = await server.ssrLoadModule('/src/lib/wage.ts')
  const { worksOn, canDo, weekdayOf } = await server.ssrLoadModule('/src/lib/staff.ts')
  const services = [{ id: 'thai', variants: [{ duration: 60, commission: 12000 }, { duration: 90, commission: 18000 }] }]
  const types = [{ id: 'reg', name: 'ประจำ', requestFee: 5000, guarantee: 40000 }, { id: 'day', name: 'รายวัน', requestFee: 0, guarantee: 0 }]
  const doc = (typeId) => ({ id: 'd1', nickname: 'x', typeId, working: false, queuePos: null, workDays: [0, 1, 2, 3, 4], active: true })
  const sv = (id, duration, isRequest) => ({ id, serviceId: 'thai', duration, price: 40000, start: 600, staffId: 'd1', bedId: null, isRequest })
  const jobs = (...items) => [{ id: 'o1', date: '2026-12-14', status: 'completed', payments: [], tip: 0, guests: [{ id: 'g', name: 'a', items }] }]
  const day = (typeId, ...items) => wageDays(jobs(...items), doc(typeId), services, types, all)[0]
  const all = { mode: 'all', rates: {} }
  const day2 = (mode, rates, ...items) => wageDays(jobs(...items), doc('reg'), services, types, { mode, rates })[0]
  const w1 = day('reg', sv('a', 60, false))
  assert.deepEqual([w1.commission, w1.topup, w1.requestFee, w1.payable], [12000, 28000, 0, 40000], 'ค่ามือไม่ถึงประกัน = เติมให้ถึง')
  const w2 = day('reg', sv('a', 60, true))
  assert.deepEqual([w2.topup, w2.requestFee, w2.payable], [28000, 5000, 45000], 'ค่ารีเควสบวกเพิ่ม ไม่ช่วยให้ถึงประกัน')
  const w3 = day('reg', sv('a', 90, true), sv('b', 90, true), sv('c', 90, true), sv('d', 90, false))
  assert.deepEqual([w3.topup, w3.requestFee, w3.payable], [0, 15000, 87000], 'ค่ามือเกินประกัน: ไม่เติม + ค่ารีเควสต่อครั้ง')
  assert.equal(day('day', sv('a', 60, true)).payable, 12000, 'ประเภทรายวัน: ไม่มีประกัน ไม่มีค่ารีเควส')
  assert.equal(wageDays(jobs(sv('a', 60, false)), doc('gone'), services, types, all)[0].payable, 12000, 'ประเภทหาไม่เจอ = ไม่มีประกัน (ไม่พัง)')
  // ค่ามือตามประเภท/รายคน: ค่าที่ตั้งไว้ชนะค่าของบริการ ไม่มี = ใช้ค่าของบริการ; โหมดอื่นไม่อ่านค่าของโหมดที่ไม่ใช้
  const one = sv('a', 60, false)
  const rates = { [rateKey('thai', 60, 'reg')]: 15000, [rateKey('thai', 60, 'd1')]: 9000 }
  const staffList = [doc('reg')]
  assert.equal(rateOf(one, services, { rules: { mode: 'all', rates }, staff: staffList }), 12000, 'โหมดเท่ากัน: ไม่สน rates')
  assert.equal(rateOf(one, services, { rules: { mode: 'type', rates }, staff: staffList }), 15000, 'ตามประเภท')
  assert.equal(rateOf(sv('a', 90, false), services, { rules: { mode: 'type', rates }, staff: staffList }), 18000, 'ไม่ได้ตั้ง = ค่าของบริการ')
  assert.equal(rateOf(one, services, { rules: { mode: 'staff', rates }, staff: staffList }), 9000, 'รายคน')
  assert.equal(rateOf({ ...one, staffId: null }, services, { rules: { mode: 'staff', rates }, staff: staffList }), 12000, 'ยังไม่ระบุหมอ = ค่าของบริการ')
  assert.equal(day2('type', rates, one).commission, 15000, 'wageDays ใช้ค่ามือตามประเภท')
  assert.equal(weekdayOf('2026-12-14'), 0, 'จันทร์ = 0')
  assert.equal(weekdayOf('2026-12-20'), 6, 'อาทิตย์ = 6')
  assert.equal(worksOn(doc('reg'), '2026-12-18'), true)
  assert.equal(worksOn(doc('reg'), '2026-12-19'), false, 'เสาร์ไม่ใช่วันทำงาน')
  assert.equal(worksOn({ ...doc('reg'), active: false }, '2026-12-18'), false, 'พักงาน')
  assert.equal(canDo(doc('reg'), 'thai'), true, 'ไม่จำกัด = ทำได้ทุกบริการ')
  assert.equal(canDo({ ...doc('reg'), serviceIds: ['foot'] }, 'thai'), false)
  // เตียง: ใช้งานได้ต่อเมื่อ เตียง ห้อง ชั้น เปิดครบ
  const { bedLive, placeOf } = await server.ssrLoadModule('/src/lib/room.ts')
  const fl = [{ id: 'f', name: 'ชั้น 1', active: true }]
  const rm = [{ id: 'r', floorId: 'f', name: 'ห้อง A', active: true }]
  const bd = { id: 'b', roomId: 'r', name: 'A1', active: true }
  assert.equal(bedLive(bd, rm, fl), true)
  assert.equal(bedLive({ ...bd, active: false }, rm, fl), false, 'เตียงปิด')
  assert.equal(bedLive(bd, [{ ...rm[0], active: false }], fl), false, 'ห้องปิด')
  assert.equal(bedLive(bd, rm, [{ ...fl[0], active: false }]), false, 'ชั้นปิด')
  assert.equal(bedLive({ ...bd, roomId: 'x' }, rm, fl), false, 'ไม่พบห้อง')
  assert.equal(placeOf(bd, rm, fl), 'ห้อง A · ชั้น 1')
  const { buildReceipt, receiptErrors } = await server.ssrLoadModule('/src/lib/receipt.ts')
  const svc = [{ id: 's', name: 'นวดเท้า', nameEn: 'Foot', variants: [] }]
  const base = { nameTh: 'ร้าน', phone: '', taxId: '', kind: 'receipt', lang: 'th', group: 'item', nameMode: 'nickname', customerInfo: 'name', packageMode: 'summary', voucherMode: 'summary', showPayments: true, showNote: false }
  const ord = { id: 'o', orderNo: 'N1', date: '2026-12-18', tip: 0, guests: [{ id: 'g', name: 'A', items: [{ id: 'i', serviceId: 's', duration: 60, price: 10000 }] }], products: [{ qty: 2, name: 'ยาหม่อง', price: 5000 }], discount: { name: '10%', amount: 2000 }, payments: [{ method: 'cash', amount: 18000, at: 600 }] }
  const rc = buildReceipt(ord, { services: svc, customers: [], packages: [], vouchers: [], settings: base })
  assert.equal(rc.gross, 20000, 'บริการ + สินค้า')
  assert.equal(rc.due, 18000, 'ยอดชำระ = หลังส่วนลด')
  assert.equal(rc.due, rc.pays[0].amount, 'ยอดชำระ = เงินที่รับ')
  assert.equal(rc.count, 2)
  assert.equal(buildReceipt(ord, { services: svc, customers: [], packages: [], vouchers: [], settings: { ...base, lang: 'en' } }).groups[0].lines[0].name, 'Foot 60 min')
  assert.equal(buildReceipt({ ...ord, tip: 1000, payments: [{ method: 'cash', amount: 19000, at: 600 }] }, { services: svc, customers: [], packages: [], vouchers: [], settings: base }).due, 19000, 'ทิปรวมในยอดชำระ')
  // บิลแพ็กเกจ/วอเชอร์ไม่มี guests: ชื่อลูกค้ามาจากการขาย, ไม่มีรายการชำระ = ใช้เวลาขาย
  const soldPk = buildReceipt({ ...ord, guests: [], products: [], discount: undefined, payments: [], soldAt: 605, packageSale: { customerId: 'c', customerName: 'บี', name: 'P', price: 100 } }, { services: svc, customers: [], packages: [], vouchers: [], settings: base })
  assert.equal(soldPk.customers, 'บี')
  assert.equal(soldPk.when, '18/12/2026 10:05')
  assert.deepEqual(buildReceipt({ ...ord, voucherSale: { name: 'V', price: 100, codes: ['GIFT-1'] } }, { services: svc, customers: [], packages: [], vouchers: [], settings: base }).codes, ['GIFT-1'])
  assert.deepEqual(receiptErrors(base), {})
  assert.ok(receiptErrors({ ...base, taxId: '123' }).taxId, 'เลขภาษีไม่ครบ 13 หลัก')
  assert.ok(receiptErrors({ ...base, kind: 'taxInvoice' }).taxId, 'ใบกำกับภาษีต้องมีเลขภาษี')
  assert.equal(receiptErrors({ ...base, kind: 'taxInvoice', taxId: '1234567890123' }).taxId, undefined)
  const { userErrors, userGuard, secretError, matchesUser, permissions } = await server.ssrLoadModule('/src/lib/user.ts')
  assert.deepEqual(permissions.map((p) => p.roles.join()), ['owner,manager,staff', 'owner,manager', 'owner'], 'สิทธิ์ตามต้นแบบ')
  const user = (id, role, extra) => ({ id, userId: id, firstName: 'ก', lastName: 'ข', email: `${id}@example.com`, phone: `08000000${id.slice(1)}`, role, active: true, passwordSet: true, pinSet: true, ...extra })
  const boss = user('u01', 'owner'), desk = user('u02', 'manager')
  const team = [boss, desk]
  assert.deepEqual(userErrors(desk, team), {})
  assert.deepEqual(Object.keys(userErrors(user('u03', 'staff', { userId: 'U01', email: 'U02@example.com', phone: '080-000-0001', pinSet: false }), team)), ['userId', 'email', 'phone', 'pin'], 'ซ้ำ + ยังไม่ตั้ง PIN')
  assert.ok(userGuard(boss, null, team, 'u02'), 'ลบเจ้าของคนสุดท้ายไม่ได้')
  assert.ok(userGuard(boss, { ...boss, role: 'manager' }, team, 'u02'), 'ลดสิทธิ์เจ้าของคนสุดท้ายไม่ได้')
  assert.ok(userGuard(boss, { ...boss, active: false }, team, 'u02'), 'พักเจ้าของคนสุดท้ายไม่ได้')
  assert.equal(userGuard(boss, null, [...team, user('u04', 'owner')], 'u02'), null, 'มีเจ้าของอีกคน = ลบได้')
  assert.ok(userGuard(boss, null, [...team, user('u04', 'owner', { active: false })], 'u02'), 'เจ้าของที่พักงานไม่นับ')

  for (const userId of ['0812345678', 'a@b']) assert.ok(userErrors({ ...desk, userId }, team).userId, `User ID ${userId} ใช้ไม่ได้`)
  assert.ok(userGuard(desk, null, team, 'u02'), 'ลบตัวเองไม่ได้')
  assert.ok(userGuard(desk, { ...desk, active: false }, team, 'u02'), 'พักตัวเองไม่ได้')
  assert.ok(secretError('pin', '123', '123'), 'PIN ต้อง 4 หลัก')
  assert.ok(secretError('pin', '12345', '12345'), 'PIN ต้อง 4 หลัก')
  assert.equal(secretError('pin', '1234', '1234'), '')
  assert.ok(secretError('pin', '1234', '4321'), 'PIN ไม่ตรงกัน')
  assert.ok(secretError('password', 'x'.repeat(7), 'x'.repeat(7)), 'รหัสผ่านสั้น')
  assert.ok(secretError('password', 'x'.repeat(8), 'y'.repeat(8)), 'ไม่ตรงกัน')
  assert.equal(secretError('password', 'x'.repeat(8), 'x'.repeat(8)), '')
  assert.equal(matchesUser(desk, '080-000-0002'), true)
  assert.equal(matchesUser(desk, 'u02@'), true)
  assert.equal(matchesUser(desk, 'zzz'), false)
  const { itemStarts, busySpans, draftSpans, nextFree, draftProblem, firstSlot } = await server.ssrLoadModule('/src/lib/booking.ts')
  assert.deepEqual(itemStarts(600, [{ duration: 60 }, { duration: 90 }, { duration: 30 }]), [600, 660, 750], 'บริการต่อกัน')
  const slot = (key, duration, staffId, bedId = null) => ({ key, serviceId: 's', duration, staffId, bedId, isRequest: false, addons: {} })
  const guest = (...items) => ({ key: items[0].key, name: '', phone: '', items })
  const taken = [
    { date: '2026-12-18', status: 'booked', guests: [{ items: [{ id: 'x', start: 660, duration: 60, staffId: 'a', bedId: 'b1' }] }] },
    { date: '2026-12-18', status: 'cancelled', guests: [{ items: [{ id: 'y', start: 600, duration: 60, staffId: 'a', bedId: 'b1' }] }] },
  ]
  assert.deepEqual(busySpans(taken, 'staffId', 'a', '2026-12-18'), [[660, 720]], 'ไม่นับออเดอร์ยกเลิก')
  assert.equal(nextFree([[600, 660], [690, 720]], 600, 60), 720, 'ช่องว่าง 30 นาทีสั้นไป')
  assert.equal(nextFree([[600, 660]], 660, 60), 660)
  const names = (_, id) => id
  const problem = (guests, start = 600) => draftProblem(guests, start, taken, '2026-12-18', names)
  assert.equal(problem([guest(slot('1', 60, 'a'))]), null, 'จบพอดีตอนคิวถัดไปเริ่ม')
  assert.ok(problem([guest(slot('1', 90, 'a'))]), 'ชนคิวที่มีอยู่')
  assert.equal(problem([guest(slot('1', 60, 'c'), slot('2', 60, 'c'))]), null, 'หมอคนเดียวทำต่อกันได้')
  assert.ok(problem([guest(slot('1', 60, 'c')), guest(slot('2', 60, 'c'))]), 'ลูกค้าสองคนใช้หมอซ้อนเวลาไม่ได้')
  assert.ok(problem([guest(slot('1', 60, null, 'b2')), guest(slot('2', 60, null, 'b2'))]), 'เตียงซ้อนกัน')
  assert.ok(problem([guest(slot('1', 0, null))]), 'ยังไม่เลือกบริการ')
  assert.ok(problem([guest(slot('1', 60, null), slot('2', 60, null))], 1380), 'เกินเวลาปิด')
  assert.deepEqual(draftSpans([guest(slot('1', 60, 'c'), slot('2', 30, 'c'))], 600, 'staffId', 'c', '1'), [[660, 690]])
  assert.equal(firstSlot(true, 935), 960)
  assert.equal(firstSlot(true, 1439), 1410, 'ดึกแค่ไหนก็ยังอยู่ในเวลาร้าน')
  assert.equal(firstSlot(false, 935), 600)
  const { payBlock, payKind } = await server.ssrLoadModule('/src/lib/payment.ts')
  assert.equal(payKind([20000, 10000], 30000, 0), 'full', 'แบ่งจ่ายครบ')
  assert.equal(payKind([10000], 30000, 0), 'partial')
  assert.equal(payKind([31000], 30000, 0), null, 'จ่ายเกินไม่ได้')
  assert.equal(payKind([0], 30000, 0), null, 'ยอดศูนย์ไม่นับเป็นบางส่วน')
  assert.equal(payKind([10000], 35000, 5000), null, 'บางส่วนใส่ทิปไม่ได้')
  assert.equal(payKind([50000, -20000], 30000, 0), null, 'ยอดติดลบ')
  assert.equal(payKind([25000], 25000, -5000), null, 'ทิปติดลบ')
  assert.equal(payKind([0], 0, 0), 'full', 'ตัดแพ็กเกจครบ ไม่มีเงินรับ')
  const due = { ...order, status: 'booked' }
  assert.equal(payBlock(due), null)
  assert.equal(payBlock({ ...due, payments: [{ id: 'p', method: 'cash', amount: 1000, at: 0 }] }), null, 'ค้างบางส่วนจ่ายต่อได้')
  assert.ok(payBlock({ ...due, payments: [{ id: 'p', method: 'cash', amount: 153000, at: 0 }] }), 'ชำระครบแล้ว')
  assert.ok(payBlock({ ...due, status: 'cancelled' }))
  assert.ok(payBlock({ ...due, status: 'no_show' }))
  assert.ok(payBlock(undefined))
  const { customerStats, linkedCustomer, matchCustomers } = await server.ssrLoadModule('/src/lib/customer.ts')
  const people = [{ id: 'c1', phone: '081-111-1111' }, { id: 'c2', phone: '082-222-2222' }]
  assert.equal(linkedCustomer(people, '0822222222', 'c1').id, 'c2', 'เบอร์ตรงมาก่อนคนที่เลือกไว้')
  assert.equal(linkedCustomer(people, '', 'c1').id, 'c1')
  assert.equal(linkedCustomer(people, '', undefined), undefined)
  const named = [{ id: 'n1', nickname: 'มาลี', firstName: 'สมหญิง' }, { id: 'n2', nickname: 'ปอ', phone: '081-234-5678' }]
  assert.equal(matchCustomers(named, '', '').length, 0, 'ยังไม่พิมพ์ ไม่เสนอใคร')
  assert.equal(matchCustomers(named, 'สมหญิง', '')[0].id, 'n1', 'ค้นด้วยชื่อจริงได้')
  assert.equal(matchCustomers(named, '', '2345')[0].id, 'n2', 'ค้นด้วยเลขบางส่วน')
  assert.equal(matchCustomers(named, 'มาลี', '081').length, 0, 'พิมพ์ทั้งคู่ต้องตรงทั้งคู่')
  const goodsBill = { id: 's', date: '2026-12-12', status: 'completed', guests: [], payments: [], tip: 0, buyer: { customerId: 'c1', name: 'a' }, products: [{ id: 'l', productId: 'pr1', name: 'x', qty: 3, price: 4000 }], discount: { name: 'd', amount: 2000 } }
  const stats = customerStats(people[0], [goodsBill, { ...goodsBill, id: 'x', status: 'cancelled' }], '2026-12-12')
  assert.equal(stats.spent, 10000, 'ยอดซื้อรวมค่าสินค้าหลังหักส่วนลด ไม่นับบิลยกเลิก')
  assert.equal(stats.visits, 0, 'ซื้อสินค้าอย่างเดียวไม่นับเป็นการมาใช้บริการ')
  assert.equal(stats.orders.length, 2, 'บิลสินค้าขึ้นในประวัติของลูกค้า')

  const { paymentStatus, netByMethod, canEditAddons } = await server.ssrLoadModule('/src/lib/format.ts')
  const paid = { status: 'booked', guests: [], tip: 0, payments: [{ method: 'cash', amount: 100 }, { method: 'cash', amount: -100 }], refunds: [{ id: 'r' }] }
  assert.equal(paymentStatus(paid), 'refunded')
  assert.equal(netByMethod(paid).size, 0, 'คืนแล้วไม่เหลือวิธีชำระ')
  assert.equal(canEditAddons(paid), true, 'คืนแล้วแก้บริการเสริมได้')
  const again = { ...paid, payments: [...paid.payments, { method: 'transfer', amount: 50 }], products: [{ id: 'l', qty: 1, price: 200 }] }
  assert.equal(paymentStatus(again), 'partial', 'คืนแล้วรับใหม่บางส่วน')
  assert.deepEqual([...netByMethod(again)], [['transfer', 50]])
  const { buildReport } = await server.ssrLoadModule('/src/lib/report.ts')
  const visit = { ...paid, id: 'v', date: '2026-12-12', status: 'completed', guests: [{ id: 'g', customerId: 'c1', name: 'a', items: [{ id: 'i', serviceId: 's1', duration: 60, price: 40000, start: 600, staffId: null }] }] }
  const after = customerStats(people[0], [visit], '2026-12-12')
  assert.equal(after.spent, 0, 'คืนเงินแล้วไม่นับเป็นยอดซื้อ')
  assert.equal(after.visits, 1, 'แต่ยังนับว่ามาใช้บริการ')
  const revenue = (o) => buildReport({ orders: [o], staff: [], staffTypes: [], commissionRules: {}, services: [{ id: 's1', name: 'x', variants: [] }], channels: [], customers: [], packages: [], shifts: [], from: '2026-12-12', to: '2026-12-12', today: '2026-12-12' }).revenue
  assert.equal(revenue({ ...visit, payments: [], refunds: [] }), 40000)
  assert.equal(revenue(visit), 0, 'คืนเงินแล้วไม่นับเป็นยอดขาย')
  console.log('package + voucher + wage + room + receipt + user + booking + payment + customer rules ok')
} finally {
  await server.close()
}
