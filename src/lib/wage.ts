import { orderItems } from './format'
import { typeOf } from './staff'
import type { Item, Order, Service, Staff, StaffType } from '../types'

/** ค่ามือของรายการ = ค่ามือของ บริการ × ระยะเวลา ในแคตตาล็อก (หาไม่เจอ = 0) + ค่ามือบริการเสริมที่เก็บไว้กับรายการ */
export const rateOf = (i: Item, services: Service[]) =>
  (services.find((s) => s.id === i.serviceId)?.variants.find((v) => v.duration === i.duration)?.commission ?? 0) + (i.addons ?? []).reduce((s, a) => s + a.commission, 0)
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
export function wageDays(orders: Order[], s: Staff, services: Service[], types: StaffType[]): WageDay[] {
  const byDate = new Map<string, Item[]>()
  for (const o of orders) {
    if (o.status !== 'completed') continue
    for (const i of orderItems(o)) if (i.staffId === s.id) byDate.set(o.date, [...(byDate.get(o.date) ?? []), i])
  }
  const type = typeOf(types, s)
  const guarantee = type?.guarantee ?? 0
  return [...byDate.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => {
      const commission = items.reduce((sum, i) => sum + rateOf(i, services), 0)
      const topup = Math.max(0, guarantee - commission)
      const requestFee = items.filter((i) => i.isRequest).length * (type?.requestFee ?? 0)
      return { key: `${s.id}|${date}`, date, items: items.sort((a, b) => a.start - b.start), commission, topup, requestFee, payable: commission + topup + requestFee }
    })
}
