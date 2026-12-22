import type { Customer, Order } from '../types'
import { itemTotal, orderTotal, paymentStatus, redeemedTotal } from './format'

const digits = (p?: string) => (p ?? '').replace(/\D/g, '')
export const samePhone = (a?: string, b?: string) => !!digits(a) && digits(a) === digits(b)
/** เบอร์ตรงมาก่อน (พิมพ์เบอร์คนอื่นทับ = เปลี่ยนลูกค้า) ไม่ตรงใครค่อยใช้คนที่เลือกไว้ */
export const linkedCustomer = (list: Customer[], phone: string, id?: string) => list.find((c) => samePhone(c.phone, phone)) ?? list.find((c) => c.id === id)

/** ลูกค้าที่ตรงกับที่พิมพ์ในหน้าขาย (ชื่อบางส่วน และ/หรือ เลขบางส่วนของเบอร์) */
export function matchCustomers(list: Customer[], name: string, phone: string) {
  const n = name.trim().toLowerCase()
  const d = digits(phone)
  if (!n && !d) return []
  return list.filter((c) => (!n || `${c.nickname} ${fullName(c)}`.toLowerCase().includes(n)) && (!d || digits(c.phone).includes(d))).slice(0, 5)
}

export const genderLabel = { female: 'หญิง', male: 'ชาย', other: 'อื่น ๆ' } as const

export const fullName = (c: Customer) => [c.firstName, c.lastName].filter(Boolean).join(' ')

/** สถิติลูกค้า — นับเฉพาะออเดอร์ที่มาใช้บริการแล้ว (ไม่นับจองล่วงหน้า/ยกเลิก/ไม่มา) */
export function customerStats(c: Customer, orders: Order[], today: string) {
  const visits = orders
    .filter((o) => o.date <= today && o.status !== 'cancelled' && o.status !== 'no_show' && o.status !== 'booked')
    .map((o) => ({ o, items: o.guests.filter((g) => g.customerId === c.id).flatMap((g) => g.items) }))
    .filter((v) => v.items.length > 0)
    .sort((a, b) => b.o.date.localeCompare(a.o.date) || Math.min(...b.items.map((i) => i.start)) - Math.min(...a.items.map((i) => i.start)))
  const items = visits.flatMap((v) => v.items)
  // ยอดซื้อ = เงินที่จ่ายจริง: ส่วนที่ตัดแพ็กเกจไม่นับซ้ำ (นับตอนซื้อแพ็กเกจแล้ว)
  const buyerOf = (o: Order) => o.packageSale?.customerId ?? o.buyer?.customerId
  const bought = orders.filter((o) => buyerOf(o) === c.id && o.status !== 'cancelled')
  const redeemed = visits.reduce((s, v) => s + (v.o.redemptions ?? []).filter((r) => v.items.some((i) => i.id === r.itemId)).reduce((x, r) => x + r.amount, 0), 0)
  const kept = visits.filter((v) => paymentStatus(v.o) !== 'refunded').flatMap((v) => v.items)
  const spent = kept.reduce((s, i) => s + itemTotal(i), 0) - redeemed + bought.reduce((s, o) => s + orderTotal(o) - redeemedTotal(o), 0)
  const top = (key: 'staffId' | 'serviceId') =>
    [...items.reduce((m, i) => (i[key] ? m.set(i[key]!, (m.get(i[key]!) ?? 0) + 1) : m), new Map<string, number>())]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
  const last = visits[0]
  return {
    spent,
    visits: visits.length,
    last: last ? { date: last.o.date, start: Math.min(...last.items.map((i) => i.start)) } : null,
    topStaff: top('staffId'),
    topServices: top('serviceId'),
    /** ทุกออเดอร์ของลูกค้า รวมที่จองล่วงหน้า/ยกเลิก */
    orders: orders.filter((o) => buyerOf(o) === c.id || o.guests.some((g) => g.customerId === c.id)),
  }
}

export const optionLabel: Record<'nationality' | 'occupation', string> = { nationality: 'สัญชาติ', occupation: 'อาชีพ' }
