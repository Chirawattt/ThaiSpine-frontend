// ข้อมูลตัวอย่างสำหรับออกแบบ UI — จะถูกแทนด้วย API ตอนทำ backend
import { addDays, todayISO } from '../lib/format'
import { issueVouchers } from '../lib/package'
import { allDays } from '../lib/staff'
import type { Addon, AppSettings, Bed, CashEntry, Channel, Customer, CustomerOption, CustomerPackage, Floor, User, PayChannel, ReceiptSettings, Guest, Item, Order, OrderStatus, Payment, PackagePlan, Product, ProductGroup, Promotion, Room, Service, ServiceGroup, Shift, Shop, Staff, StaffType, Voucher, VoucherCampaign } from '../types'

const h = (hh: number, mm = 0) => hh * 60 + mm
const B = (n: number) => n * 100

const d = new Date()
const TODAY = todayISO()
const YESTERDAY = addDays(TODAY, -1)
const TOMORROW = addDays(TODAY, 1)
export const dayCode = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
// เลขออเดอร์ = YYMMDD ของวันใช้บริการ + ลำดับในวันนั้น
export const orderNoFor = (date: string, n: number) => `${date.slice(2).replaceAll('-', '')}-${String(n).padStart(3, '0')}`

export const staffTypes: StaffType[] = [
  { id: 'regular', name: 'ประจำ', requestFee: 0, guarantee: 40000 },
  { id: 'daily', name: 'รายวัน', requestFee: 0, guarantee: 0 },
  { id: 'temp', name: 'ชั่วคราว', requestFee: 0, guarantee: 0 },
]

const person = (id: string, nickname: string, typeId: string, working: boolean, queuePos: number | null, extra: Partial<Staff> = {}): Staff => ({ id, nickname, typeId, working, queuePos, workDays: allDays, active: true, ...extra })
export const staff: Staff[] = [
  person('s1', 'ฝน', 'regular', true, 1),
  person('s2', 'แก้ว', 'regular', true, 2),
  person('s3', 'นก', 'regular', true, 3),
  person('s4', 'ต่าย', 'daily', true, 4),
  person('s5', 'เอ๋', 'daily', true, 5),
  person('s6', 'จอย', 'regular', false, null),
  person('s7', 'ปุ้ย', 'daily', false, null),
  person('s8', 'เมย์', 'regular', false, null, { active: false }),
]

export const floors: Floor[] = [
  { id: 'f1', name: 'ชั้น 1', active: true },
  { id: 'f2', name: 'ชั้น 2', active: true },
]

export const rooms: Room[] = [
  { id: 'ra', floorId: 'f1', name: 'ห้อง A', code: 'A', color: '#2563eb', private: false, active: true },
  { id: 'rb', floorId: 'f1', name: 'ห้อง B', code: 'B', color: '#16a34a', private: false, active: true },
  { id: 'rf', floorId: 'f1', name: 'โซนนวดเท้า', code: 'F', color: '#ca8a04', private: false, active: true },
  { id: 'rc', floorId: 'f2', name: 'ห้องคู่ C', code: 'C', color: '#7c3aed', private: true, active: true },
]

const bed = (id: string, roomId: string, kind: Bed['kind'] = 'bed'): Bed => ({ id, roomId, name: id, code: id, kind, active: true })
export const beds: Bed[] = [bed('A1', 'ra'), bed('A2', 'ra'), bed('B1', 'rb'), bed('B2', 'rb'), bed('C1', 'rc'), bed('C2', 'rc'), bed('F1', 'rf', 'chair'), bed('F2', 'rf', 'chair'), bed('F3', 'rf', 'chair')]

export const serviceGroups: ServiceGroup[] = [
  { id: 'massage', name: 'Massage', active: true },
  { id: 'oil', name: 'Oil Massage', active: true },
  { id: 'foot', name: 'Foot', active: true },
]
export const services: Service[] = [
  { id: 'thai', groupId: 'massage', name: 'นวดไทย', short: 'นวดไทย', nameEn: 'Thai Massage', bedKinds: ['bed'], active: true, variants: [{ duration: 60, price: B(400), cost: 0, commission: B(120) }, { duration: 90, price: B(550), cost: 0, commission: B(180) }, { duration: 120, price: B(700), cost: 0, commission: B(240) }] },
  { id: 'oil', groupId: 'oil', name: 'นวดน้ำมันอโรมา', short: 'อโรมา', nameEn: 'Aroma Oil Massage', bedKinds: ['bed'], active: true, variants: [{ duration: 60, price: B(700), cost: 0, commission: B(180) }, { duration: 90, price: B(950), cost: 0, commission: B(270) }, { duration: 120, price: B(1200), cost: 0, commission: B(360) }] },
  { id: 'foot', groupId: 'foot', name: 'นวดเท้า', short: 'นวดเท้า', nameEn: 'Foot Massage', bedKinds: ['chair'], active: true, variants: [{ duration: 30, price: B(250), cost: 0, commission: B(70) }, { duration: 60, price: B(400), cost: 0, commission: B(140) }] },
  { id: 'neck', groupId: 'massage', name: 'นวดคอ บ่า ไหล่', short: 'คอบ่าไหล่', nameEn: 'Neck, Shoulder & Back Massage', bedKinds: ['bed', 'chair'], active: true, variants: [{ duration: 30, price: B(250), cost: 0, commission: B(70) }, { duration: 60, price: B(400), cost: 0, commission: B(140) }] },
  { id: 'herbal', groupId: 'massage', name: 'นวดประคบสมุนไพร', short: 'ประคบ', nameEn: 'Herbal Compress Massage', bedKinds: ['bed'], active: true, variants: [{ duration: 90, price: B(800), cost: 0, commission: B(240) }] },
]

export const addons: Addon[] = [
  { id: 'ad1', name: 'ยาหม่อง', groupIds: ['massage'], active: true, options: [{ id: 'ao1', name: 'ยาหม่อง', price: B(30), commission: B(0) }] },
]

export const promotions: Promotion[] = [
  { id: 'pm1', name: 'ลดต้อนรับปลายปี', kind: 'pct', value: 10, from: addDays(TODAY, -10), to: addDays(TODAY, 20), active: true },
  { id: 'pm2', name: 'ส่วนลดสมาชิก', kind: 'amount', value: B(50), from: addDays(TODAY, -30), to: addDays(TODAY, 200), active: true },
  { id: 'pm3', name: 'โปรเดือนที่แล้ว', kind: 'pct', value: 15, from: addDays(TODAY, -60), to: addDays(TODAY, -20), active: true },
]

export const productGroups: ProductGroup[] = [
  { id: 'pg1', name: 'เก๊กฮวย' },
  { id: 'pg2', name: 'ยาหม่อง' },
]
export const products: Product[] = [
  { id: 'p1', groupId: 'pg1', name: 'เล็ก', barcode: '', price: B(40), cost: B(15), stock: 24, active: true },
  { id: 'p2', groupId: 'pg1', name: 'ใหญ่', barcode: '', price: B(55), cost: B(22), stock: 12, active: true },
  { id: 'p3', groupId: 'pg2', name: 'ยาหม่อง', barcode: '', price: B(100), cost: B(45), stock: 8, active: true },
]

export const channels: Channel[] = [
  { id: 'walkin', name: 'Walk-in', kind: 'walkin', active: true },
  { id: 'phone', name: 'โทรศัพท์', kind: 'booking', active: true },
  { id: 'line', name: 'LINE', kind: 'booking', active: true },
  { id: 'email', name: 'อีเมล', kind: 'booking', active: true },
  { id: 'web', name: 'เว็บไซต์', kind: 'booking', active: true },
  { id: 'fb', name: 'Facebook Messenger', kind: 'booking', active: true },
  { id: 'direct', name: 'จองกับหน้าร้าน', kind: 'booking', active: true },
  { id: 'klook', name: 'Klook', kind: 'agency', active: true },
  { id: 'gowabi', name: 'Gowabi', kind: 'agency', active: true },
  { id: 'traveloka', name: 'Traveloka', kind: 'agency', active: true },
]

export const payChannels: PayChannel[] = [
  ...['Visa', 'Master Card', 'JCB', 'Union Pay'].map((name, i) => ({ id: `card${i + 1}`, method: 'card' as const, name, active: true })),
  ...['TrueMoney', 'WeChat', 'AliPay', 'LINE Pay', 'Rabbit LINE Pay', 'ShopeePay'].map((name, i) => ({ id: `ew${i + 1}`, method: 'ewallet' as const, name, active: true })),
]

export const cancelReasons = ['ลูกค้ายกเลิก', 'ลูกค้าเปลี่ยนเวลา', 'จองซ้ำ', 'หมอไม่ว่าง']

let seq = 0
const item = (serviceId: string, duration: number, start: number, staffId: string | null, bedId: string | null, isRequest = false): Item => {
  const v = services.find((s) => s.id === serviceId)!.variants.find((x) => x.duration === duration)!
  return { id: `i${++seq}`, serviceId, duration, price: v.price, start, staffId, bedId, isRequest }
}
const guest = (name: string, ...items: Item[]): Guest => ({ id: `g${++seq}`, name, items })
const paid = (method: Payment['method'], amount: number, at: number): Payment => ({ id: `p${++seq}`, method, amount, at })
const order = (n: number, channelId: string, status: OrderStatus, guests: Guest[], payments: Payment[] = [], extra: Partial<Order> = {}): Order => ({
  id: `o${n}`,
  orderNo: '', // ใส่ทีหลังตามวันที่ของออเดอร์
  date: TODAY,
  channelId,
  status,
  guests,
  payments,
  tip: 0,
  ...extra,
})

const seed: Order[] = [
  order(1, 'walkin', 'completed', [guest('คุณมาลี', item('thai', 60, h(10, 30), 's1', 'A1'))], [paid('cash', B(400), h(11, 32))]),
  order(2, 'line', 'completed', [guest('Anna', item('oil', 90, h(11), 's2', 'C1')), guest('Tom', item('oil', 90, h(11), 's3', 'C2'))], [paid('transfer', B(1900), h(12, 35))], { phone: '081-234-5678' }),
  order(3, 'phone', 'in_service', [guest('คุณสมชาย', item('thai', 120, h(13), 's1', 'A1', true))], [], { phone: '089-111-2222', note: 'ปวดหลังล่าง เน้นเบา ๆ' }),
  order(4, 'walkin', 'in_service', [guest('Walk-in', item('foot', 60, h(13, 30), 's4', 'F1'))]),
  order(5, 'klook', 'booked', [guest('Kenji', item('oil', 60, h(15), 's5', 'B1'))], [], { agencyRef: 'KL-88412' }),
  order(6, 'phone', 'booked', [guest('คุณนิด', item('neck', 30, h(15, 30), null, null))], [], { phone: '086-555-0101' }),
  order(7, 'line', 'booked', [guest('คุณเจน', item('herbal', 90, h(17), 's2', 'B2', true))]),
  order(8, 'walkin', 'cancelled', [guest('Walk-in', item('thai', 60, h(12), 's4', 'A2'))], [], { cancelReason: 'ลูกค้าเปลี่ยนเวลา' }),
  order(9, 'phone', 'booked', [guest('คุณปอ', item('foot', 60, h(19), 's3', 'F2'))]),
  // เมื่อวาน
  order(10, 'walkin', 'completed', [guest('คุณวิทย์', item('thai', 90, h(11), 's1', 'A1'))], [paid('cash', B(550), h(12, 35))], { date: YESTERDAY }),
  order(11, 'line', 'completed', [guest('Mia', item('oil', 60, h(14), 's2', 'B1'))], [paid('card', B(700), h(15, 5))], { date: YESTERDAY }),
  order(12, 'phone', 'no_show', [guest('คุณต้น', item('neck', 60, h(16), 's3', 'A2'))], [], { date: YESTERDAY }),
  // ย้อนหลัง (ให้หน้าลูกค้ามีประวัติ)
  order(16, 'phone', 'completed', [guest('คุณสมชาย', item('thai', 120, h(14), 's1', 'A1', true))], [paid('cash', B(700), h(16, 5))], { date: addDays(TODAY, -7), phone: '089-111-2222' }),
  order(17, 'phone', 'completed', [guest('คุณสมชาย', item('herbal', 90, h(15), 's1', 'B2', true))], [paid('transfer', B(800), h(16, 35))], { date: addDays(TODAY, -21), phone: '089-111-2222' }),
  order(18, 'walkin', 'completed', [guest('คุณมาลี', item('foot', 60, h(11), 's3', 'F1'))], [paid('cash', B(400), h(12, 5))], { date: addDays(TODAY, -12) }),
  order(19, 'line', 'completed', [guest('Anna', item('oil', 60, h(16), 's2', 'B1'))], [paid('card', B(700), h(17, 5))], { date: addDays(TODAY, -30), phone: '081-234-5678' }),
  // พรุ่งนี้
  order(13, 'phone', 'booked', [guest('คุณแพร', item('herbal', 90, h(13), 's2', 'B2', true))], [], { date: TOMORROW, phone: '081-777-8888' }),
  order(14, 'klook', 'booked', [guest('Lucas', item('oil', 90, h(15), 's6', 'C1')), guest('Emma', item('oil', 90, h(15), 's7', 'C2'))], [], { date: TOMORROW, agencyRef: 'KL-90233' }),
  order(15, 'line', 'booked', [guest('คุณบี', item('foot', 60, h(18), null, null))], [], { date: TOMORROW }),
]

export const ageRanges = ['ต่ำกว่า 20', '20–29', '30–39', '40–49', '50 ขึ้นไป']
const options = (prefix: string, names: string[]): CustomerOption[] => names.map((name, i) => ({ id: `${prefix}${i + 1}`, name, active: true }))
export const nationalities = options('na', ['ไทย', 'จีน', 'ญี่ปุ่น', 'เกาหลี', 'อินเดีย', 'รัสเซีย', 'อเมริกัน', 'อังกฤษ', 'เยอรมัน', 'ฝรั่งเศส', 'อื่น ๆ'])
export const occupations = options('oc', ['พนักงานบริษัท', 'ธุรกิจส่วนตัว', 'ข้าราชการ', 'นักเรียน/นักศึกษา', 'เกษียณ', 'อื่น ๆ'])
// รหัสสมาชิก = ปี ค.ศ. + เลขรัน 4 หลัก
export const memberCodeFor = (n: number) => `${TODAY.slice(0, 4)}${String(n).padStart(4, '0')}`

const birthdayThisMonth = `1988-${TODAY.slice(5, 7)}-${TODAY.slice(8, 10) === '28' ? '27' : '28'}`
export const customers: Customer[] = [
  { id: 'c1', memberCode: memberCodeFor(1), nickname: 'คุณมาลี', phone: '082-345-6789', firstName: 'มาลี', lastName: 'ศรีสุข', gender: 'female', ageRange: '50 ขึ้นไป', nationality: 'ไทย', occupation: 'เกษียณ', notes: [{ text: 'ความดันสูง ห้ามกดแรงบริเวณคอ', at: addDays(TODAY, -12) }], createdAt: addDays(TODAY, -90) },
  { id: 'c2', memberCode: memberCodeFor(2), nickname: 'Anna', phone: '081-234-5678', firstName: 'Anna', lastName: 'Schmidt', gender: 'female', ageRange: '30–39', nationality: 'เยอรมัน', email: 'anna.s@example.com', notes: [{ text: 'ชอบน้ำมันกลิ่นลาเวนเดอร์', at: addDays(TODAY, -30) }], createdAt: addDays(TODAY, -30) },
  { id: 'c3', memberCode: memberCodeFor(3), nickname: 'คุณสมชาย', phone: '089-111-2222', firstName: 'สมชาย', lastName: 'ใจดี', gender: 'male', ageRange: '40–49', nationality: 'ไทย', occupation: 'ธุรกิจส่วนตัว', birthday: birthdayThisMonth, lineId: 'somchai.j', notes: [{ text: 'ปวดหลังล่าง', at: addDays(TODAY, -21) }, { text: 'ปวดหลังล่าง เน้นเบา ๆ', at: TODAY }], createdAt: addDays(TODAY, -60) },
  { id: 'c4', memberCode: memberCodeFor(4), nickname: 'คุณนิด', phone: '086-555-0101', gender: 'female', ageRange: '30–39', nationality: 'ไทย', notes: [], createdAt: addDays(TODAY, -5) },
  { id: 'c5', memberCode: memberCodeFor(5), nickname: 'คุณวิทย์', phone: '084-222-3333', gender: 'male', ageRange: '20–29', nationality: 'ไทย', occupation: 'พนักงานบริษัท', notes: [], createdAt: addDays(TODAY, -2) },
  { id: 'c6', memberCode: memberCodeFor(6), nickname: 'Mia', gender: 'female', ageRange: '20–29', nationality: 'อังกฤษ', notes: [], createdAt: addDays(TODAY, -1) },
  { id: 'c7', memberCode: memberCodeFor(7), nickname: 'คุณต้น', phone: '087-444-5555', gender: 'male', nationality: 'ไทย', notes: [], createdAt: addDays(TODAY, -3) },
  { id: 'c8', memberCode: memberCodeFor(8), nickname: 'คุณแพร', phone: '081-777-8888', firstName: 'แพรวา', gender: 'female', ageRange: '20–29', nationality: 'ไทย', notes: [{ text: 'แพ้น้ำมันงา', at: addDays(TODAY, -1) }], createdAt: addDays(TODAY, -1) },
  { id: 'c9', memberCode: memberCodeFor(9), nickname: 'Kenji', gender: 'male', ageRange: '30–39', nationality: 'ญี่ปุ่น', notes: [], createdAt: TODAY },
  { id: 'c10', memberCode: memberCodeFor(10), nickname: 'คุณหญิง', phone: '085-999-0000', gender: 'female', ageRange: '40–49', nationality: 'ไทย', notes: [], createdAt: addDays(TODAY, -120) },
]

// ผูกลูกค้าในออเดอร์ตัวอย่างกับฐานลูกค้า (ด้วยชื่อ)
const byName = new Map(customers.map((c) => [c.nickname, c.id]))
// ออเดอร์ย้อนหลัง 9 วัน (เสร็จแล้ว จ่ายเงินสด) ให้หน้าค่ามือมีข้อมูล — ไม่ผูกลูกค้า
const pattern: [string, number][] = [['thai', 60], ['thai', 90], ['oil', 60], ['thai', 120], ['foot', 60], ['neck', 60], ['oil', 90], ['herbal', 90]]
const regulars = ['คุณมาลี', 'Anna', 'คุณนิด', 'คุณวิทย์', 'Mia', 'คุณต้น', 'คุณหญิง']
const past: Order[] = []
for (let k = 1; k <= 9; k++)
  ['s1', 's2', 's3', 's4', 's5', 's6'].forEach((sid, j) => {
    const n = (k + j) % 4
    for (let t = 0; t < n; t++) {
      const [svc, dur] = pattern[(k * 7 + j * 3 + t) % pattern.length]
      const start = h(10) + t * 150 + (j % 3) * 15
      const it = item(svc, dur, start, sid, null, (k + j + t) % 5 === 0)
      const x = k + j + t
      // ผสมช่องทางจอง วิธีชำระ และลูกค้าประจำบางส่วน ให้หน้ารายงานไม่แบนเป็นสีเดียว
      const who = x % 3 === 0 ? regulars[x % regulars.length] : 'Walk-in'
      const method = (['cash', 'transfer', 'card', 'ewallet', 'transfer'] as const)[x % 5]
      past.push(order(100 + past.length, ['walkin', 'phone', 'line', 'klook'][x % 4], 'completed', [guest(who, it)], [paid(method, it.price, start + dur + 5)], { date: addDays(TODAY, -k) }))
    }
    if ((k + j) % 7 === 3) {
      const status = k % 2 ? 'cancelled' : 'no_show'
      past.push(order(100 + past.length, 'phone', status, [guest('Walk-in', item('thai', 60, h(19), sid, null))], [], { date: addDays(TODAY, -k), ...(status === 'cancelled' ? { cancelReason: cancelReasons[(k + j) % cancelReasons.length] } : {}) }))
    }
  })
const allSeed = [...seed, ...past]

export const orders = allSeed.map((o) => ({
  ...o,
  orderNo: orderNoFor(o.date, allSeed.filter((x) => x.date === o.date).indexOf(o) + 1),
  guests: o.guests.map((g) => (byName.has(g.name) ? { ...g, customerId: byName.get(g.name) } : g)),
}))


// กะที่ปิดแล้ว เก่าสุดก่อน — ยอดเปิดกะถัดไป = ยอดนับตอนปิดกะก่อนหน้า
const entry = (id: string, kind: CashEntry['kind'], category: string, amount: number, note: string, at: number): CashEntry => ({ id, kind, category, amount, note, at })
const shiftNo = (date: string) => `${date.replaceAll('-', '')}-1`
const D2 = addDays(TODAY, -2)
const D1 = addDays(TODAY, -1)
export const pastShifts: Shift[] = [
  { no: shiftNo(D2), date: D2, openedAt: h(9), counted: B(2500), entries: [
      entry('e1', 'order', 'บริการ', B(800), `#${orderNoFor(D2, 2)}`, h(12)),
      entry('e2', 'order', 'บริการ', B(550), `#${orderNoFor(D2, 4)}`, h(15)),
      entry('e4', 'tip', 'ทิปหมอ', -B(50), `ทิป #${orderNoFor(D2, 4)}`, h(15, 5)),
      entry('e3', 'out', 'ค่าน้ำ', -B(350), 'ค่าน้ำประปา', h(16)),
    ], closedAt: h(21), closeExpected: B(3450), closeCounted: B(3400), closeNote: 'ทอนเงินลูกค้าผิด 50 บาท' },
  { no: shiftNo(D1), date: D1, openedAt: h(9), counted: B(3400), entries: [
      entry('e5', 'order', 'บริการ', B(700), `#${orderNoFor(D1, 1)}`, h(11)),
      entry('e6', 'order', 'บริการ', B(400), `#${orderNoFor(D1, 3)}`, h(14)),
      entry('e7', 'out', 'ซื้อของเข้าร้าน', -B(1500), 'น้ำมันนวด ผ้าขนหนู', h(15)),
      entry('e8', 'out', 'ค่าไฟ', -B(1000), 'ค่าไฟประจำเดือน', h(17)),
    ], closedAt: h(21), closeExpected: B(2000), closeCounted: B(2000) },
]

// แพ็กเกจตัวอย่างที่ลูกค้าถืออยู่
export const customerPackages: CustomerPackage[] = [
  { id: 'p1', customerId: 'c3', name: 'นวดไทย 10 ครั้ง', kind: 'times', serviceIds: ['thai'], total: 10, left: 6, boughtAt: addDays(TODAY, -45), expiresAt: addDays(TODAY, 135) },
  { id: 'p2', customerId: 'c3', name: 'บัตรเติมเงิน 3,000', kind: 'cash', total: B(3000), left: B(1200), boughtAt: addDays(TODAY, -30), expiresAt: addDays(TODAY, 150) },
  { id: 'p3', customerId: 'c3', name: 'นวดเท้า 5 ครั้ง', kind: 'times', serviceIds: ['foot'], total: 5, left: 0, boughtAt: addDays(TODAY, -58), expiresAt: addDays(TODAY, 30) },
  { id: 'p5', customerId: 'c3', name: 'นวดน้ำมัน 10 ชั่วโมง', kind: 'hours', serviceIds: ['oil'], total: 600, left: 240, boughtAt: addDays(TODAY, -20), expiresAt: addDays(TODAY, 160) },
  { id: 'p6', customerId: 'c3', name: 'ส่วนลดสมาชิก 10%', kind: 'percent', total: 10, left: 3, boughtAt: addDays(TODAY, -15), expiresAt: addDays(TODAY, 75) },
  { id: 'p4', customerId: 'c1', name: 'นวดน้ำมัน 5 ครั้ง', kind: 'times', serviceIds: ['oil'], total: 5, left: 2, boughtAt: addDays(TODAY, -80), expiresAt: addDays(TODAY, -10) },
]

export const packagePlans: PackagePlan[] = [
  { id: 'pk1', name: 'นวดไทย 10 ครั้ง', kind: 'times', price: B(3000), value: 10, validityDays: 180, services: { mode: 'some', ids: ['thai'] }, active: true },
  { id: 'pk2', name: 'บัตรเติมเงิน 3,000 แถม 500', kind: 'cash', price: B(3000), value: B(3500), validityDays: 365, services: { mode: 'all', ids: [] }, active: true },
  { id: 'pk3', name: 'นวดน้ำมัน 10 ชั่วโมง', kind: 'hours', price: B(5500), value: 600, validityDays: 180, services: { mode: 'all', ids: [] }, active: false },
]

export const voucherCampaigns: VoucherCampaign[] = [
  { id: 'vc1', name: 'บัตรของขวัญ 500', purpose: 'sale', kind: 'cash', value: B(500), prefix: 'GIFT', services: { mode: 'all', ids: [] }, products: { mode: 'none', ids: [] }, active: true, price: B(500), codesPerSale: 1, validityDays: 90, from: '', to: '', quota: 0 },
  { id: 'vc2', name: 'คูปองต้อนรับ ลด 10%', purpose: 'giveaway', kind: 'percent', value: 10, prefix: 'WEL', services: { mode: 'all', ids: [] }, products: { mode: 'all', ids: [] }, active: true, price: 0, codesPerSale: 0, validityDays: 0, from: TODAY, to: addDays(TODAY, 60), quota: 100 },
]

// โค้ดแจกของแคมเปญตัวอย่าง (โค้ดสุ่มใหม่ทุกครั้งที่โหลดหน้า)
export const vouchers: Voucher[] = voucherCampaigns.filter((c) => c.purpose === 'giveaway').flatMap((c) => issueVouchers(c, c.quota, new Set(), c.from, c.to))

export const defaultSettings: AppSettings = { paymentTime: 'actual', boardView: 'staff', requireGender: false, requireAgencyRef: false, requireCardType: false }

// ข้อมูลตัวอย่าง ไม่ใช่ข้อมูลจริงของร้าน
export const defaultShop: Shop = {
  info: { code: '0001', name: 'Thai Spine', branch: 'สาขาหลัก', email: 'hello@example.com', phone: '0812345678', facebook: '', lineId: 'thaispine', address: '123 ถนนตัวอย่าง ตำบลตัวอย่าง อำเภอเมือง จังหวัดตัวอย่าง 10000' },
  hours: Array.from({ length: 7 }, () => ({ open: true, from: 10 * 60, to: 24 * 60 })),
}

export const users: User[] = [
  { id: 'u1', userId: 'owner', firstName: 'สมหญิง', lastName: 'ตัวอย่าง', email: 'owner@example.com', phone: '0800000001', role: 'owner', active: true, passwordSet: true, pinSet: true },
  { id: 'u2', userId: 'nam', firstName: 'น้ำ', lastName: 'ตัวอย่าง', email: 'nam@example.com', phone: '0800000002', role: 'manager', active: true, passwordSet: true, pinSet: true },
]
/** ผู้ใช้ที่ล็อกอินอยู่ (จำลอง จนกว่าจะมีระบบล็อกอิน) */
export const currentUserId = 'u2'

export const defaultReceipt: ReceiptSettings = {
  nameTh: defaultShop.info.name, addressTh: defaultShop.info.address, nameEn: 'Thai Spine', addressEn: '123 Example Road, Example District, Example Province 10000',
  phone: defaultShop.info.phone, taxId: '', logo: '/logo-black.png', kind: 'receipt', lang: 'th', group: 'item', nameMode: 'nickname', customerInfo: 'name',
  packageMode: 'summary', voucherMode: 'summary', showPayments: true, showPosId: false, showNote: false, showSignature: false,
}
