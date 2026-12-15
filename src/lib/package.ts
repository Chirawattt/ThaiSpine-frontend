import { baht, itemTotal, orderTotal, paidAmount, toSatang } from './format'
import type { CustomerPackage, Item, Order, PackageKind, ProductLine, Redemption, Scope, Voucher, VoucherCampaign } from '../types'

export interface RedeemPick {
  walletId: string
  /** id ของรายการบริการ หรือ productId ของสินค้าในบิล */
  itemId: string
}

/** กระเป๋าที่ใช้จ่ายบิลได้: แพ็กเกจของลูกค้า หรือโค้ดวอเชอร์ */
export type Wallet = CustomerPackage | Voucher
export const isVoucher = (w: Wallet): w is Voucher => 'code' in w
const allows = (ids: string[] | undefined, id: string) => !ids || ids.includes(id)

/** บรรทัดในบิลที่กระเป๋านี้จ่ายได้ — price: ครั้ง/ชั่วโมงจ่ายแค่นี้, value: เงิน/ส่วนลดคิดจากนี้ */
export interface Target {
  id: string
  price: number
  value: number
  guest?: string
  item?: Item
  product?: ProductLine
}
/** แพ็กเกจใช้ได้เฉพาะรายการของเจ้าของ ไม่รวมสินค้า · วอเชอร์ใช้ได้ทุกคนในบิล และสินค้า (ยกเว้นแบบนับครั้ง) */
export function targets(w: Wallet, o: Order): Target[] {
  const services = o.guests
    .filter((g) => isVoucher(w) || g.customerId === w.customerId)
    .flatMap((g) => g.items.filter((i) => allows(w.serviceIds, i.serviceId)).map((item) => ({ id: item.id, price: item.price, value: itemTotal(item), guest: g.name, item })))
  if (!isVoucher(w) || w.kind === 'times') return services
  const goods = (o.products ?? []).filter((l) => allows(w.productIds, l.productId)).map((product) => ({ id: product.productId, price: product.qty * product.price, value: product.qty * product.price, product }))
  return [...services, ...goods]
}

/** ยังมีสิทธิ์เหลือ และอยู่ในช่วงใช้ได้ ณ วันใช้บริการ */
export const walletLive = (w: Wallet, date: string) => w.left > 0 && w.expiresAt >= date && (!isVoucher(w) || w.startsAt <= date)
/** ส่วนลด %: คิดจากรายการที่กระเป๋านี้ใช้ได้ */
export const percentOff = (w: Wallet, o: Order) => Math.round((targets(w, o).reduce((s, t) => s + t.value, 0) * w.total) / 100)

/**
 * ตัดแพ็กเกจ/วอเชอร์ตามลำดับที่เลือก (เงิน = ตามยอด, ครั้ง = 1 ต่อรายการ, ชั่วโมง = ตามนาทีของรายการ) · รายการละหนึ่งกระเป๋า
 * ครั้ง/ชั่วโมง จ่ายแค่ค่าบริการ บริการเสริมจ่ายเงินเอง · ตัวที่ใช้ไม่ได้ถูกข้าม (ผู้เรียกเทียบจำนวนเพื่อรู้)
 */
export function redeem(order: Order, wallets: Wallet[], picks: RedeemPick[]): Redemption[] {
  let due = orderTotal(order) - paidAmount(order)
  const left = new Map(wallets.map((w) => [w.id, w.left]))
  const done = new Set((order.redemptions ?? []).map((r) => r.itemId))
  const out: Redemption[] = []
  for (const { walletId, itemId } of picks) {
    const w = wallets.find((x) => x.id === walletId)
    // ออเดอร์ขายสินค้าที่ยังไม่บันทึกไม่มีวันที่ ผู้เรียกใส่วันนี้มาแล้ว
    if (!w || w.kind === 'percent' || !walletLive(w, order.date) || done.has(itemId)) continue
    const target = targets(w, order).find((t) => t.id === itemId)
    if (!target) continue
    const have = left.get(w.id)!
    const amount = Math.min(w.kind === 'cash' ? Math.min(target.value, have) : target.price, due)
    const cut = w.kind === 'cash' ? amount : w.kind === 'times' ? 1 : target.item!.duration
    if (amount <= 0 || cut > have) continue
    out.push({ id: `r${Date.now()}${out.length}`, ...(isVoucher(w) ? { voucherId: w.id, free: w.free } : { packageId: w.id }), itemId, name: isVoucher(w) ? `${w.name} (${w.code})` : w.name, amount, cut })
    left.set(w.id, have - cut)
    due -= amount
    done.add(itemId)
  }
  return out
}

// 32 ตัว หาร 256 ลงตัว จึงสุ่มไม่เอนเอียง · ตัด 0/O 1/I ที่อ่านสับสน
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** โค้ดวอเชอร์ใช้แทนเงินได้ จึงต้องเดาไม่ได้: คำนำหน้า + สุ่ม 6 ตัว ไม่ซ้ำกับ taken (เติมเข้า taken ให้) */
export function newCodes(prefix: string, n: number, taken: Set<string>) {
  const out: string[] = []
  while (out.length < n) {
    const code = prefix + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CHARS[b % CHARS.length]).join('')
    if (taken.has(code)) continue
    taken.add(code)
    out.push(code)
  }
  return out
}

const scopeIds = (s: Scope) => (s.mode === 'all' ? undefined : s.mode === 'some' ? s.ids : [])
export const issueVouchers = (c: VoucherCampaign, n: number, taken: Set<string>, startsAt: string, expiresAt: string): Voucher[] =>
  newCodes(c.prefix, n, taken).map((code) => ({
    id: `v-${code}`, campaignId: c.id, code, name: c.name, kind: c.kind,
    total: c.value, left: c.kind === 'percent' ? 1 : c.value,
    startsAt, expiresAt, free: c.purpose === 'giveaway' || undefined, serviceIds: scopeIds(c.services), productIds: scopeIds(c.products),
  }))

/** ค้นโค้ดที่ลูกค้ายื่น — คืนโค้ด หรือข้อความว่าใช้ไม่ได้เพราะอะไร */
export function findVoucher(input: string, vouchers: Voucher[], campaigns: VoucherCampaign[], order: Order, date: string): Voucher | string {
  const code = input.trim().toUpperCase()
  const v = vouchers.find((x) => x.code === code)
  if (!v) return 'ไม่พบโค้ดนี้'
  if (!campaigns.find((c) => c.id === v.campaignId)?.active) return 'วอเชอร์นี้ปิดใช้งานอยู่'
  if (v.left <= 0) return 'โค้ดนี้ใช้หมดแล้ว'
  if (date < v.startsAt) return 'โค้ดนี้ยังไม่ถึงวันเริ่มใช้'
  if (date > v.expiresAt) return 'โค้ดนี้หมดอายุแล้ว'
  if (!targets(v, order).length) return 'โค้ดนี้ใช้กับรายการในบิลนี้ไม่ได้'
  return v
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
