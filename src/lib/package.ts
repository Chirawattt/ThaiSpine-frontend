import { baht, itemTotal, orderTotal, paidAmount, toSatang } from './format'
import type { CustomerPackage, Item, Order, PackageKind, Redemption } from '../types'

export interface RedeemPick {
  packageId: string
  itemId: string
}

const inScope = (p: CustomerPackage, i: Item) => !p.serviceIds || p.serviceIds.includes(i.serviceId)
/** รายการของเจ้าของแพ็กเกจที่อยู่ในขอบเขตบริการ (ใช้แทนคนอื่นไม่ได้) */
export const ownItems = (p: CustomerPackage, o: Order) => o.guests.filter((g) => g.customerId === p.customerId).flatMap((g) => g.items.filter((i) => inScope(p, i)).map((item) => ({ guest: g.name, item })))
/** ยังมีสิทธิ์เหลือ และไม่หมดอายุ ณ วันใช้บริการ */
export const packageLive = (p: CustomerPackage, date: string) => p.left > 0 && p.expiresAt >= date
/** แพ็กเกจส่วนลด %: ลดจากรายการของเจ้าของแพ็กเกจเท่านั้น */
export const percentOff = (p: CustomerPackage, o: Order) => Math.round((ownItems(p, o).reduce((s, x) => s + itemTotal(x.item), 0) * p.total) / 100)

/**
 * ตัดแพ็กเกจตามลำดับที่เลือก (เงิน = ตามยอด, ครั้ง = 1 ต่อรายการ, ชั่วโมง = ตามนาทีของรายการ) · รายการละหนึ่งแพ็กเกจ
 * ครั้ง/ชั่วโมง จ่ายแค่ค่าบริการ บริการเสริมจ่ายเงินเอง · ตัวที่ใช้ไม่ได้ถูกข้าม (ผู้เรียกเทียบจำนวนเพื่อรู้)
 */
export function redeem(order: Order, packages: CustomerPackage[], picks: RedeemPick[]): Redemption[] {
  let due = orderTotal(order) - paidAmount(order)
  const left = new Map(packages.map((p) => [p.id, p.left]))
  const done = new Set((order.redemptions ?? []).map((r) => r.itemId))
  const out: Redemption[] = []
  for (const { packageId, itemId } of picks) {
    const p = packages.find((x) => x.id === packageId)
    if (!p || p.kind === 'percent' || !packageLive(p, order.date) || done.has(itemId)) continue
    const item = ownItems(p, order).find((x) => x.item.id === itemId)?.item
    if (!item) continue
    const have = left.get(p.id)!
    const amount = Math.min(p.kind === 'cash' ? Math.min(itemTotal(item), have) : item.price, due)
    const cut = p.kind === 'cash' ? amount : p.kind === 'times' ? 1 : item.duration
    if (amount <= 0 || cut > have) continue
    out.push({ id: `r${Date.now()}${out.length}`, packageId, itemId, name: p.name, amount, cut })
    left.set(p.id, have - cut)
    due -= amount
    done.add(itemId)
  }
  return out
}

export const kindLabel: Record<PackageKind, string> = { cash: 'แทนเงินสด', times: 'จำนวนครั้ง', hours: 'ชั่วโมงบริการ', percent: 'ส่วนลด (%)' }

export const hoursText = (min: number) => `${Math.floor(min / 60)} ชม.${min % 60 ? ` ${min % 60} นาที` : ''}`

/** มูลค่าที่ลูกค้าได้รับ เช่น ฿500 · 10 ครั้ง · 5 ชม. · 10% (ใช้ได้ 3 ครั้ง) */
export const valueText = (kind: PackageKind, v: number, uses?: number) =>
  kind === 'cash' ? `฿${baht(v)}` : kind === 'hours' ? hoursText(v) : kind === 'percent' ? `${v}%${uses ? ` (ใช้ได้ ${uses} ครั้ง)` : ''}` : `${v} ครั้ง`

/** ชื่อช่องกรอกมูลค่าตามประเภท */
export const valueLabel: Record<PackageKind, string> = {
  cash: 'มูลค่าแทนเงินสดที่ได้รับ (บาท)',
  times: 'จำนวนครั้งที่ได้รับ',
  hours: 'จำนวนชั่วโมงที่ได้รับ',
  percent: 'ส่วนลด (%)',
}

// ช่องกรอกเป็นหน่วยที่คนคุ้น (บาท/ชั่วโมง) แต่เก็บเป็นสตางค์/นาที
export const valueToInput = (kind: PackageKind, v: number) => String(kind === 'cash' ? v / 100 : kind === 'hours' ? v / 60 : v)
export const valueFromInput = (kind: PackageKind, t: string) =>
  kind === 'cash' ? toSatang(t) : kind === 'hours' ? Math.round(Number.parseFloat(t) * 60) : Number.parseFloat(t)

export function valueError(kind: PackageKind, t: string) {
  const n = Number.parseFloat(t)
  if (!(n > 0)) return 'ใส่ค่ามากกว่า 0'
  if ((kind === 'times' || kind === 'percent') && !Number.isInteger(n)) return 'ใส่เป็นจำนวนเต็ม'
  if (kind === 'percent' && n > 100) return 'ส่วนลดไม่เกิน 100%'
  return ''
}

/** จำนวนเต็มตั้งแต่ min ขึ้นไป */
export const intError = (t: string, min = 1) => {
  const n = Number(t)
  return t.trim() && Number.isInteger(n) && n >= min ? '' : `ใส่จำนวนเต็มตั้งแต่ ${min} ขึ้นไป`
}
