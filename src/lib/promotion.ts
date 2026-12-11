import { baht } from './format'
import type { Promotion } from '../types'

/** ใช้ได้ในวันนั้นไหม: เปิดอยู่ + อยู่ในช่วงวันที่ */
export const promoLive = (p: Promotion, date: string) => p.active && p.from <= date && date <= p.to

/** ส่วนลดจากยอด base (สตางค์) ลดเกินยอดไม่ได้ */
export const promoAmount = (p: Promotion, base: number) => Math.min(base, p.kind === 'pct' ? Math.round((base * p.value) / 100) : p.value)

export const promoLabel = (p: Promotion) => (p.kind === 'pct' ? `${p.value}%` : `฿${baht(p.value)}`)
