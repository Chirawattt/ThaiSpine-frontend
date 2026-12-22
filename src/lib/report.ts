import { genderLabel } from './customer'
import { addDays, addonsTotal, isSaleOnly, orderTotal, paymentStatus, productsTotal, redeemedTotal } from './format'
import { wageDays } from './wage'
import type { Channel, CommissionRules, Customer, CustomerPackage, Item, Order, PayMethod, Service, Shift, Staff, StaffType } from '../types'

export const FIRST_HOUR = 10
export const LAST_HOUR = 23
const NONE = 'ไม่ระบุ'

export interface Tally {
  key: string
  label: string
  count: number
  revenue: number
}
export interface ItemRow {
  order: Order
  item: Item
  guest: string
  customerId?: string
}

/** นับ+รวมยอดตามกลุ่ม เรียงมาก → น้อยตามจำนวน */
function tally<T>(rows: T[], key: (r: T) => string, label: (k: string) => string, revenue: (r: T) => number = () => 0): Tally[] {
  const m = new Map<string, Tally>()
  for (const r of rows) {
    const k = key(r)
    const t = m.get(k) ?? { key: k, label: label(k), count: 0, revenue: 0 }
    t.count++
    t.revenue += revenue(r)
    m.set(k, t)
  }
  return [...m.values()].sort((a, b) => b.count - a.count || b.revenue - a.revenue)
}

/** ทุกวันในช่วง from..to (รวมปลายทั้งสอง) */
export const daysIn = (from: string, to: string) => {
  const out: string[] = []
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d)
  return out
}
const weekday = (iso: string) => new Date(`${iso}T00:00:00`).getDay()

/**
 * รายงานตามช่วงวันที่ — รายรับคิดตามวันใช้บริการ (ไม่รวมยกเลิก/ไม่มา/คืนเงิน) ส่วน "เงินเข้า" คิดตามยอดชำระ
 * แพ็กเกจนับรายรับตอนขาย ยอดที่ตัดแพ็กเกจจึงหักออกจากรายรับ ไม่ให้นับซ้ำ
 * shortcut: Payment.at เป็นนาทีไม่มีวันที่ จึงใช้วันที่ของออเดอร์แทนวันที่ชำระ; ไม่มีข้อมูลวอเชอร์/VAT จึงไม่คิด
 */
export function buildReport(input: { orders: Order[]; staff: Staff[]; staffTypes: StaffType[]; commissionRules: CommissionRules; services: Service[]; channels: Channel[]; customers: Customer[]; packages: CustomerPackage[]; shifts: Shift[]; from: string; to: string; today: string }) {
  const { orders, staff, staffTypes, commissionRules, services, channels, customers, packages, shifts, from, to, today } = input
  const inRange = orders.filter((o) => o.date >= from && o.date <= to)
  // คืนเงินแล้วไม่นับเป็นยอดขาย (ค่ามือยังนับ เพราะคิดจากออเดอร์ที่เสร็จแล้ว)
  const isLive = (o: Order) => o.status !== 'cancelled' && o.status !== 'no_show' && paymentStatus(o) !== 'refunded'
  const liveAll = inRange.filter(isLive)
  // live = ออเดอร์บริการ (มีลูกค้า); ออเดอร์ขายสินค้าอย่างเดียวนับแค่ยอดสินค้า ไม่เข้าจำนวนบิล/ลูกค้า/ช่องทาง
  const live = liveAll.filter((o) => !isSaleOnly(o))
  const rows: ItemRow[] = live.flatMap((o) => o.guests.flatMap((g) => g.items.map((item) => ({ order: o, item, guest: g.name, customerId: g.customerId }))))

  const serviceRevenue = rows.reduce((s, r) => s + r.item.price, 0)
  const addonRevenue = rows.reduce((s, r) => s + addonsTotal(r.item), 0)
  const billDiscount = liveAll.reduce((s, o) => s + (o.discount?.amount ?? 0), 0)
  const productRevenue = liveAll.reduce((s, o) => s + productsTotal(o), 0)
  const packageRevenue = liveAll.reduce((s, o) => s + (o.packageSale?.price ?? 0), 0)
  const voucherRevenue = liveAll.reduce((s, o) => s + (o.voucherSale?.price ?? 0), 0)
  // วอเชอร์แจกฟรีไม่เคยรับเงินไว้ → ยอดที่ใช้นับเป็นส่วนลด ส่วนแพ็กเกจ/วอเชอร์ที่ขายแล้วนับรายรับไปตอนขาย
  const freeRedeemed = liveAll.reduce((s, o) => s + (o.redemptions ?? []).reduce((x, r) => x + (r.free ? r.amount : 0), 0), 0)
  const packageRedeemed = liveAll.reduce((s, o) => s + redeemedTotal(o), 0) - freeRedeemed
  const tips = live.reduce((s, o) => s + o.tip, 0)
  const entries = shifts.filter((s) => s.date >= from && s.date <= to).flatMap((s) => s.entries)
  const cashIn = entries.filter((e) => e.kind === 'in').reduce((s, e) => s + e.amount, 0)
  // ทิปหมอจ่ายจากลิ้นชักไปแล้วและนับเป็นรายรับทิปอยู่แล้ว จึงไม่รวมในรายจ่ายแคชเชียร์
  const cashOut = entries.filter((e) => e.kind === 'out').reduce((s, e) => s - e.amount, 0)

  const byMethod: Record<PayMethod, number> = { cash: 0, transfer: 0, card: 0, ewallet: 0 }
  for (const o of inRange) for (const p of o.payments) byMethod[p.method] += p.amount

  const commissionCost = staff.reduce((s, st) => s + wageDays(orders, st, services, staffTypes, commissionRules).filter((d) => d.date >= from && d.date <= to).reduce((x, d) => x + d.payable, 0), 0)

  const guestsTotal = live.reduce((s, o) => s + o.guests.length, 0)

  // ลูกค้า: ยูนีค = ลูกค้าที่บันทึกชื่อ (นับครั้งเดียว) + แขกที่ไม่ระบุชื่อ (นับคนละคน)
  const named = new Set(rows.map((r) => r.customerId).filter((id): id is string => !!id))
  const guests = live.flatMap((o) => o.guests)
  const anonymous = guests.filter((g) => !g.customerId).length
  const firstVisit = new Map<string, string>()
  for (const o of orders) if (isLive(o)) for (const g of o.guests) if (g.customerId && (!firstVisit.has(g.customerId) || o.date < firstVisit.get(g.customerId)!)) firstVisit.set(g.customerId, o.date)
  const fresh = [...named].filter((id) => firstVisit.get(id)! >= from).length
  const hasPackage = new Set(packages.filter((p) => p.left > 0 && p.expiresAt >= today).map((p) => p.customerId))
  const person = (c: Customer | undefined, pick: (c: Customer) => string | undefined) => (c ? (pick(c) ?? NONE) : NONE)
  const people = [...[...named].map((id) => customers.find((c) => c.id === id)), ...Array<undefined>(anonymous).fill(undefined)]
  const demo = (pick: (c: Customer) => string | undefined) => tally(people, (c) => person(c, pick), (k) => k)

  const perDay = daysIn(from, to).map((date) => {
    const os = live.filter((o) => o.date === date)
    return { date, revenue: liveAll.filter((o) => o.date === date).reduce((s, o) => s + orderTotal(o) - redeemedTotal(o), 0), bills: os.length }
  })
  const weekdays = [0, 1, 2, 3, 4, 5, 6].map((w) => {
    const ds = perDay.filter((d) => weekday(d.date) === w)
    return { revenue: ds.length ? ds.reduce((s, d) => s + d.revenue, 0) / ds.length : 0, bills: ds.length ? ds.reduce((s, d) => s + d.bills, 0) / ds.length : 0 }
  })

  const cancelled = inRange.filter((o) => o.status === 'cancelled')
  const noShow = inRange.filter((o) => o.status === 'no_show')

  return {
    serviceRevenue,
    addonRevenue,
    productRevenue,
    discountTotal: billDiscount + freeRedeemed,
    voucherRevenue,
    packageRevenue,
    packageRedeemed,
    tips,
    cashIn,
    revenue: serviceRevenue + addonRevenue + productRevenue + packageRevenue + voucherRevenue - billDiscount - freeRedeemed - packageRedeemed + tips + cashIn,
    bills: live.length,
    pax: guestsTotal,
    byMethod,
    paid: Object.values(byMethod).reduce((s, v) => s + v, 0),
    commissionCost,
    cashOut,
    services: tally(rows, (r) => r.item.serviceId, (k) => services.find((s) => s.id === k)?.name ?? k, (r) => r.item.price),
    channels: tally(live, (o) => o.channelId, (k) => channels.find((c) => c.id === k)?.name ?? k, orderTotal),
    hours: Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => rows.filter((r) => Math.floor(r.item.start / 60) === FIRST_HOUR + i).length),
    perDay,
    weekdays,
    customers: { unique: named.size + anonymous, fresh, returning: named.size - fresh, anonymous, withPackage: [...named].filter((id) => hasPackage.has(id)).length, cancelled: cancelled.reduce((s, o) => s + o.guests.length, 0), noShow: noShow.reduce((s, o) => s + o.guests.length, 0) },
    gender: demo((c) => (c.gender ? genderLabel[c.gender] : undefined)),
    age: demo((c) => c.ageRange),
    nationality: demo((c) => c.nationality),
    cancelReasons: tally(cancelled, (o) => o.cancelReason ?? NONE, (k) => k),
    itemRows: rows,
  }
}
export type Report = ReturnType<typeof buildReport>
