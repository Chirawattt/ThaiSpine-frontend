import type { Customer, CustomerPackage, Order, PackageKind, PayMethod, ReceiptSettings, Service, Voucher } from '../types'
import { genderLabel } from './customer'
import { baht, grossTotal, orderTotal, redeemedTotal } from './format'
import { hoursText, kindLabel, walletLive } from './package'

type Lang = 'th' | 'en'

export const labels = {
  th: { receipt: 'ใบเสร็จรับเงิน', taxInvoice: 'ใบกำกับภาษีอย่างย่อ', no: 'เลขที่', date: 'วันที่', customer: 'ลูกค้า', guest: 'ลูกค้าคนที่', qty: 'จำนวน', item: 'รายการ', amount: 'จำนวนเงิน (บาท)', products: 'สินค้า', count: (n: number) => `รวม ${n} รายการ`, before: 'ยอดก่อนส่วนลด', discount: 'ส่วนลด', after: 'ยอดหลังหักส่วนลด', redeemed: 'ตัดจาก', tip: 'ทิป', due: 'ยอดชำระ', pkg: 'แพ็กเกจคงเหลือ', vch: 'เวาเชอร์คงเหลือ', note: 'หมายเหตุ', sign: 'ผู้รับเงิน', taxId: 'เลขประจำตัวผู้เสียภาษี', tel: 'โทร', pos: 'POS ID', times: 'ครั้ง', min: 'นาที', sample: 'ตัวอย่าง', codes: 'โค้ดวอเชอร์' },
  en: { receipt: 'Receipt', taxInvoice: 'Abbreviated Tax Invoice', no: 'No.', date: 'Date', customer: 'Customer', guest: 'Guest', qty: 'Qty', item: 'Item', amount: 'Amount (THB)', products: 'Products', count: (n: number) => `${n} item${n === 1 ? '' : 's'}`, before: 'Subtotal', discount: 'Discount', after: 'After discount', redeemed: 'Redeemed from', tip: 'Tip', due: 'Total paid', pkg: 'Remaining packages', vch: 'Remaining vouchers', note: 'Note', sign: 'Received by', taxId: 'Tax ID', tel: 'Tel', pos: 'POS ID', times: 'times', min: 'min', sample: 'Sample', codes: 'Voucher codes' },
}
const methodEn: Record<PayMethod, string> = { cash: 'Cash', transfer: 'Transfer', card: 'Card', ewallet: 'E-wallet' }
const methodTh: Record<PayMethod, string> = { cash: 'เงินสด', transfer: 'เงินโอน', card: 'บัตร', ewallet: 'อีวอลเล็ต' }
const kindEn: Record<PackageKind, string> = { cash: 'Cash credit', times: 'Sessions', hours: 'Hours', percent: 'Discount' }

/** ใบเสร็จแสดงทศนิยม 2 ตำแหน่งเสมอ */
export const money = (satang: number) => (satang / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

export interface Line { qty: number; name: string; amount: number }
export interface Group { title?: string; lines: Line[] }
export interface Model {
  lang: Lang
  no: string
  when: string
  /** บรรทัด "ลูกค้า: ..." แสดงเมื่อเลือกแสดงข้อมูลลูกค้า (โหมดตามรายการ) */
  customers: string
  groups: Group[]
  count: number
  gross: number
  discount?: { name: string; amount: number }
  total: number
  redeemed: Line[]
  tip: number
  due: number
  pays: { label: string; amount: number }[]
  wallets: { title: string; rows: { name: string; left: string }[] }[]
  /** โค้ดวอเชอร์ที่ขายในบิลนี้ */
  codes: string[]
  note?: string
}

export interface Ctx { services: Service[]; customers: Customer[]; packages: CustomerPackage[]; vouchers: Voucher[]; settings: ReceiptSettings }

const leftText = (kind: PackageKind, left: number, lang: Lang) =>
  kind === 'cash' ? `฿${baht(left)}` : kind === 'hours' ? (lang === 'th' ? hoursText(left) : `${(left / 60).toFixed(1)} hr`) : `${left} ${labels[lang].times}`

/** แพ็กเกจ/วอเชอร์คงเหลือ: summary = รวมตามประเภท, split = แยกรายใบ */
function walletRows(list: { name: string; kind: PackageKind; left: number }[], mode: 'summary' | 'split', lang: Lang) {
  if (mode === 'split') return list.map((w) => ({ name: w.name, left: leftText(w.kind, w.left, lang) }))
  const sum = new Map<PackageKind, number>()
  for (const w of list) sum.set(w.kind, (sum.get(w.kind) ?? 0) + w.left)
  return [...sum].map(([kind, left]) => ({ name: lang === 'th' ? kindLabel[kind] : kindEn[kind], left: leftText(kind, left, lang) }))
}

export function buildReceipt(o: Order, ctx: Ctx): Model {
  const { settings: s } = ctx
  const lang = s.lang
  const l = labels[lang]
  const svcName = (id: string) => { const v = ctx.services.find((x) => x.id === id); return (lang === 'th' ? v?.name : v?.nameEn) ?? id }
  const cust = (id?: string) => ctx.customers.find((c) => c.id === id)

  const guestName = (g: { name: string; customerId?: string }, n: number) => {
    const c = cust(g.customerId)
    const base = c ? (s.nameMode === 'real' ? [c.firstName, c.lastName].filter(Boolean).join(' ') || c.nickname : c.nickname) : g.name
    if (s.customerInfo === 'none') return `${l.guest} ${n}`
    return s.customerInfo === 'gender' && c?.gender ? `${base} (${genderLabel[c.gender]})` : base
  }
  const itemLines = (g: Order['guests'][number]): Line[] =>
    g.items.flatMap((i) => [{ qty: 1, name: `${svcName(i.serviceId)} ${i.duration} ${l.min}`, amount: i.price }, ...(i.addons ?? []).map((a) => ({ qty: 1, name: a.name, amount: a.price }))])
  const extra: Line[] = [
    ...(o.products ?? []).map((p) => ({ qty: p.qty, name: p.name, amount: p.qty * p.price })),
    ...(o.packageSale ? [{ qty: 1, name: o.packageSale.name, amount: o.packageSale.price }] : []),
    ...(o.voucherSale ? [{ qty: 1, name: o.voucherSale.name, amount: o.voucherSale.price }] : []),
  ]

  const names = o.guests.map((g, i) => guestName(g, i + 1))
  const groups: Group[] =
    s.group === 'customer'
      ? [...o.guests.map((g, i) => ({ title: names[i], lines: itemLines(g) })), ...(extra.length ? [{ title: o.guests.length ? l.products : undefined, lines: extra }] : [])]
      : [{ lines: [...o.guests.flatMap(itemLines), ...extra] }]

  // ยอดสินค้า/แพ็กเกจที่ขายรวมอยู่ใน grossTotal แล้ว (ดู format.ts) — assert ใน npm run check
  const wallets: Model['wallets'] = []
  const custIds = new Set([...o.guests.map((g) => g.customerId), o.packageSale?.customerId, o.buyer?.customerId].filter(Boolean) as string[])
  const pk = ctx.packages.filter((p) => custIds.has(p.customerId) && walletLive(p, o.date))
  if (pk.length) wallets.push({ title: l.pkg, rows: walletRows(pk, s.packageMode, lang) })
  const used = new Set((o.redemptions ?? []).map((r) => r.voucherId).filter(Boolean))
  const vc = ctx.vouchers.filter((v) => used.has(v.id) && v.left > 0)
  if (vc.length) wallets.push({ title: l.vch, rows: walletRows(vc.map((v) => ({ name: `${v.name} (${v.code})`, kind: v.kind, left: v.left })), s.voucherMode, lang) })

  const byMethod = new Map<PayMethod, number>()
  for (const p of o.payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount)
  // ไม่มียอดรับเงิน (ตัดวอเชอร์เต็มจำนวน) ใช้เวลาขาย
  const at = o.payments.at(-1)?.at ?? o.soldAt
  const buyer = o.buyer ?? (o.packageSale && { name: o.packageSale.customerName, customerId: o.packageSale.customerId })

  return {
    lang,
    no: o.receiptNo ?? o.orderNo,
    when: `${(o.payments.at(-1)?.date ?? o.date).split('-').reverse().join('/')}${at === undefined ? '' : ` ${clock(at)}`}`,
    // บิลขายสินค้า/แพ็กเกจไม่มี guests → แสดงผู้ซื้อ
    customers: s.customerInfo === 'none' ? '' : buyer ? guestName(buyer, 1) : s.group === 'item' ? names.join(', ') : '',
    groups,
    count: groups.reduce((n, g) => n + g.lines.length, 0),
    gross: grossTotal(o),
    discount: o.discount && o.discount.amount ? { name: o.discount.name, amount: o.discount.amount } : undefined,
    total: orderTotal(o),
    redeemed: (o.redemptions ?? []).map((r) => ({ qty: 1, name: r.name, amount: r.amount })),
    tip: o.tip,
    due: orderTotal(o) - redeemedTotal(o) + o.tip,
    pays: s.showPayments ? [...byMethod].map(([m, amount]) => ({ label: (lang === 'th' ? methodTh : methodEn)[m], amount })) : [],
    wallets,
    codes: o.voucherSale?.codes ?? [],
    note: s.showNote ? o.note : undefined,
  }
}

/** ข้อความผิดพลาดของฟอร์มตั้งค่าใบเสร็จ (key ว่าง = ผ่าน) */
export function receiptErrors(r: ReceiptSettings) {
  const e: Partial<Record<'nameTh' | 'phone' | 'taxId', string>> = {}
  if (!r.nameTh.trim()) e.nameTh = 'กรอกชื่อร้าน (ภาษาไทย)'
  const digits = r.phone.replace(/\D/g, '')
  if (r.phone.trim() && (digits.length < 9 || digits.length > 10)) e.phone = 'เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก'
  const tax = r.taxId.replace(/\D/g, '')
  if (r.taxId.trim() && (tax.length !== 13 || tax !== r.taxId.trim())) e.taxId = 'เลขประจำตัวผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก'
  else if (r.kind === 'taxInvoice' && !tax) e.taxId = 'ใบกำกับภาษีต้องมีเลขประจำตัวผู้เสียภาษี'
  return e
}
