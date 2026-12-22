import type { Item, Order, PaymentStatus, PayMethod } from '../types'

// ช่วงเวลาที่ตารางคิวแสดง / รับจองได้
export const DAY_START = 10 * 60
export const DAY_END = 24 * 60

const pad = (n: number) => String(n).padStart(2, '0')
export const parseISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => toISODate(new Date())
export const addDays = (iso: string, n: number) => {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}
export const isISODate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseISO(s).getTime())
/** อ. 8 ธ.ค. 2569 */
export const thaiDate = (iso: string) => parseISO(iso).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
export const thaiDateShort = (iso: string) => parseISO(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
export const thaiDateLong = (iso: string) => parseISO(iso).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const baht = (satang: number) =>
  (satang / 100).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

export const toSatang = (bahtText: string) => {
  const n = Number.parseFloat(bahtText.replace(/,/g, ''))
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

// รูปแบบเวลาไทย 13.00
export const hhmm = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, '0')}.${String(min % 60).padStart(2, '0')}`

export const nowMinutes = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

export const orderItems = (o: Order) => o.guests.flatMap((g) => g.items)
export const productsTotal = (o: Order) => (o.products ?? []).reduce((s, l) => s + l.qty * l.price, 0)
export const addonsTotal = (i: Item) => (i.addons ?? []).reduce((s, a) => s + a.price, 0)
/** ราคาบริการ + บริการเสริมของรายการ */
export const itemTotal = (i: Item) => i.price + addonsTotal(i)
/** ยอดก่อนหักส่วนลด */
export const grossTotal = (o: Order) => orderItems(o).reduce((s, i) => s + itemTotal(i), 0) + productsTotal(o) + (o.packageSale?.price ?? 0) + (o.voucherSale?.price ?? 0)
export const redeemedTotal = (o: Order) => (o.redemptions ?? []).reduce((s, r) => s + r.amount, 0)
export const orderTotal = (o: Order) => grossTotal(o) - (o.discount?.amount ?? 0)
/** แก้บริการเสริมได้ถึงก่อนรับเงินก้อนแรก (รวมตอนบริการเสร็จแล้วรอจ่าย) */
export const canEditAddons = (o: Order) => ['booked', 'in_service', 'completed'].includes(o.status) && !o.receiptNo && paidAmount(o) === 0 && !o.redemptions?.length
/** ออเดอร์ขายสินค้าอย่างเดียว (ไม่มีลูกค้า/คิว) */
export const isSaleOnly = (o: Order) => o.guests.length === 0
/** จ่ายแล้ว = เงินที่รับ (ไม่รวมทิป) + ยอดที่แพ็กเกจจ่ายแทน */
export const paidAmount = (o: Order) => o.payments.reduce((s, p) => s + p.amount, 0) - o.tip + redeemedTotal(o)

/** ยอดรับสุทธิต่อวิธีชำระ (หักคืนแล้ว) — ตัดวิธีที่เหลือ 0 */
export function netByMethod(o: Order) {
  const sums = new Map<PayMethod, number>()
  for (const p of o.payments) sums.set(p.method, (sums.get(p.method) ?? 0) + p.amount)
  return new Map([...sums].filter(([, amount]) => amount !== 0))
}

export function paymentStatus(o: Order): PaymentStatus {
  // server ออกเลขใบเสร็จเมื่อจ่ายครบ (รวมบิลยอด 0)
  if (o.receiptNo) return 'paid'
  const paid = paidAmount(o)
  if (o.refunds?.length && paid <= 0) return 'refunded'
  // ลด 100% = ยอดเป็น 0 แต่ถือว่าชำระแล้ว
  if ((o.discount || o.packageSale || o.voucherSale) && orderTotal(o) === 0) return 'paid'
  if (paid <= 0) return 'unpaid'
  return paid >= orderTotal(o) ? 'paid' : 'partial'
}
