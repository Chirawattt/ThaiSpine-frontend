import { orderItems } from './format'
import { typeOf } from './staff'
import type { CommissionRules, Item, Order, Service, Staff, StaffType } from '../types'

export const rateKey = (serviceId: string, duration: number, targetId: string) => `${serviceId}|${duration}|${targetId}`

/** ใช้คิดค่ามือ: กติกาที่ตั้งไว้ + รายชื่อหมอ (ไว้หาประเภทของหมอเจ้าของรายการ) */
export interface Pay {
  rules: CommissionRules
  staff: Staff[]
}

/** ค่ามือของรายการ = ค่ามือของ บริการ × ระยะเวลา (หาไม่เจอ = 0; โหมดตามประเภท/รายคน ใช้ค่าของประเภท/หมอก่อน ไม่มี = ค่าของบริการ) + ค่ามือบริการเสริมที่เก็บไว้กับรายการ */
export function rateOf(i: Item, services: Service[], pay: Pay) {
  const base = services.find((s) => s.id === i.serviceId)?.variants.find((v) => v.duration === i.duration)?.commission ?? 0
  const { mode, rates } = pay.rules
  const target = mode === 'type' ? pay.staff.find((s) => s.id === i.staffId)?.typeId : mode === 'staff' ? i.staffId : undefined
  const own = target ? rates[rateKey(i.serviceId, i.duration, target)] : undefined
  return (own ?? base) + (i.addons ?? []).reduce((s, a) => s + a.commission, 0)
}
export const itemName = (i: Item, services: Service[], lang: 'th' | 'en' = 'th') => {
  const s = services.find((x) => x.id === i.serviceId)
  return `${(lang === 'th' ? s?.name : s?.nameEn) ?? i.serviceId} ${i.duration} ${lang === 'th' ? 'นาที' : 'min'}`
}

export interface WageDay {
  /** "staffId|date" ใช้บอกว่าวันนี้ถูกเคลียร์รอบไหน */
  key: string
  date: string
  items: Item[]
  commission: number
  /** เติมให้ถึงประกันมือ (นับจากค่ามืออย่างเดียว ค่ารีเควสไม่ช่วยให้ถึงประกัน) */
  topup: number
  /** ค่ารีเควส = จำนวนรายการที่ลูกค้าขอหมอ × ค่ารีเควสของประเภท */
  requestFee: number
  /** ค่ามือที่ต้องจ่ายของวัน = max(ประกันมือ, ค่ามือรวม) + ค่ารีเควส */
  payable: number
}

/** ค่ามือรายวันของหมอ ใหม่ → เก่า — นับเฉพาะออเดอร์ที่เสร็จแล้ว; shortcut: วันที่มีงานเท่านั้นได้ประกันมือ (ยังไม่มีข้อมูลเข้างานย้อนหลัง) */
export function wageDays(orders: Order[], s: Staff, services: Service[], types: StaffType[], rules: CommissionRules): WageDay[] {
  const byDate = new Map<string, Item[]>()
  for (const o of orders) {
    if (o.status !== 'completed') continue
    for (const i of orderItems(o)) if (i.staffId === s.id) byDate.set(o.date, [...(byDate.get(o.date) ?? []), i])
  }
  const type = typeOf(types, s)
  const guarantee = type?.guarantee ?? 0
  const pay = { rules, staff: [s] }
  return [...byDate.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => {
      const commission = items.reduce((sum, i) => sum + rateOf(i, services, pay), 0)
      const topup = Math.max(0, guarantee - commission)
      const requestFee = items.filter((i) => i.isRequest).length * (type?.requestFee ?? 0)
      return { key: `${s.id}|${date}`, date, items: items.sort((a, b) => a.start - b.start), commission, topup, requestFee, payable: commission + topup + requestFee }
    })
}
