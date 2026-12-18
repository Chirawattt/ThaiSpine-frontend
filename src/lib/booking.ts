import type { Order } from '../types'
import type { AddonSelection } from './addon'
import { DAY_END, DAY_START } from './format'

/** หนึ่งบริการในใบจองที่กำลังกรอก */
export interface ItemDraft {
  key: string
  serviceId: string
  /** 0 = ยังไม่เลือกบริการ */
  duration: number
  staffId: string | null
  bedId: string | null
  isRequest: boolean
  addons: AddonSelection
}

export interface GuestDraft {
  key: string
  name: string
  phone: string
  /** ลูกค้าที่เลือกเอง (มาจากหน้าลูกค้า หรือเพิ่งสร้าง) — ไม่มีก็จับคู่จากเบอร์ */
  customerId?: string
  items: ItemDraft[]
}

export type Span = [from: number, to: number]
export type Resource = 'staffId' | 'bedId'

/** เวลาเริ่มของแต่ละบริการ: ต่อกันในลูกค้าคนเดียว (ลูกค้าทุกคนเริ่มพร้อมกัน) */
export const itemStarts = (start: number, items: { duration: number }[]) =>
  items.map((_, i) => items.slice(0, i).reduce((s, x) => s + x.duration, start))

/** ช่วงที่หมอ/เตียงถูกจองไว้แล้วในวันนั้น (ไม่นับยกเลิก/ไม่มา) */
export const busySpans = (orders: Order[], kind: Resource, id: string, date: string, ignoreItemId?: string): Span[] =>
  orders
    .filter((o) => o.date === date && o.status !== 'cancelled' && o.status !== 'no_show')
    .flatMap((o) => o.guests.flatMap((g) => g.items))
    .filter((i) => i[kind] === id && i.id !== ignoreItemId)
    .map((i) => [i.start, i.start + i.duration])

/** ช่วงที่รายการอื่นในใบจองเดียวกันใช้หมอ/เตียงนี้ */
export const draftSpans = (guests: GuestDraft[], start: number, kind: Resource, id: string, exceptKey: string): Span[] =>
  guests.flatMap((g) => {
    const starts = itemStarts(start, g.items)
    return g.items.flatMap((i, n): Span[] => (i.key !== exceptKey && i[kind] === id && i.duration ? [[starts[n], starts[n] + i.duration]] : []))
  })

export const overlaps = (spans: Span[], from: number, to: number) => spans.some(([a, b]) => a < to && from < b)

/** เวลาเร็วสุดตั้งแต่ from ที่ว่างยาวพอ duration นาที */
export const nextFree = (spans: Span[], from: number, duration: number) =>
  [from, ...spans.map((s) => s[1]).sort((a, b) => a - b)].find((t) => t >= from && !overlaps(spans, t, t + duration))!

/** เวลาเริ่มที่เสนอให้: วันนี้ = ครึ่งชั่วโมงถัดไป, วันอื่น = เปิดร้าน */
export const firstSlot = (isToday: boolean, now: number) =>
  isToday ? Math.min(Math.max(DAY_START, Math.ceil(now / 30) * 30), DAY_END - 30) : DAY_START

/** เหตุที่ยังบันทึกไม่ได้ (null = บันทึกได้) — names ใช้แสดงชื่อหมอ/เตียงในข้อความ */
export function draftProblem(guests: GuestDraft[], start: number, orders: Order[], date: string, name: (kind: Resource, id: string) => string): string | null {
  for (const [gi, g] of guests.entries()) {
    const who = `ลูกค้าคนที่ ${gi + 1}`
    const starts = itemStarts(start, g.items)
    for (const [n, i] of g.items.entries()) {
      if (!i.duration) return `${who} ยังไม่ได้เลือกบริการ`
      const from = starts[n]
      const to = from + i.duration
      if (to > DAY_END) return `${who} เสร็จเกินเวลาปิดร้าน`
      for (const kind of ['staffId', 'bedId'] as const) {
        const id = i[kind]
        if (id && overlaps([...busySpans(orders, kind, id, date), ...draftSpans(guests, start, kind, id, i.key)], from, to))
          return `${who}: ${name(kind, id)} ไม่ว่างช่วงนี้`
      }
    }
  }
  return null
}
