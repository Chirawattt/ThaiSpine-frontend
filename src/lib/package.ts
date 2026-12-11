import { baht, toSatang } from './format'
import type { PackageKind } from '../types'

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
