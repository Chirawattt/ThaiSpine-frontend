import type { Shift } from '@/types'

export const drawerCash = (s: Shift) => s.counted + s.entries.reduce((t, e) => t + e.amount, 0)
/** รอบที่เท่าไรของวัน (ส่วนท้ายของเลขกะ YYYYMMDD-n) */
export const shiftRound = (s: Shift) => Number(s.no.split('-')[1])

export const cashInTotal = (s: Shift) => s.entries.reduce((t, e) => t + Math.max(e.amount, 0), 0)
export const cashOutTotal = (s: Shift) => s.entries.reduce((t, e) => t + Math.max(-e.amount, 0), 0)

export type CashRowType = 'open' | 'in' | 'out' | 'close'
export interface CashRow {
  /** ลำดับในกะ ใช้เรียงตามเวลา */
  i: number
  id: string
  at: number
  type: CashRowType
  category: string
  note: string
  /** แถวเปิด/ปิดกะไม่มีจำนวน (ยอดอยู่ที่ balance) */
  amount: number | null
  /** ยอดเงินในลิ้นชักหลังรายการนี้ */
  balance: number
}

/** แถวของกะ: เปิดกะ → รายการเงินเข้า/ออก (พร้อมยอดสะสม) → ปิดกะ (ถ้าปิดแล้ว) */
export function cashRows(s: Shift): CashRow[] {
  let balance = s.counted
  const rows: CashRow[] = [{ i: 0, id: 'open', at: s.openedAt, type: 'open', category: 'เปิดกะ', note: s.openNote ?? '', amount: null, balance }]
  for (const e of s.entries) {
    balance += e.amount
    rows.push({ i: rows.length, id: e.id, at: e.at, type: e.amount >= 0 ? 'in' : 'out', category: e.category, note: e.note, amount: e.amount, balance })
  }
  if (s.closedAt !== undefined && s.closeCounted !== undefined)
    rows.push({ i: rows.length, id: 'close', at: s.closedAt, type: 'close', category: 'ปิดกะ', note: s.closeNote ?? '', amount: null, balance: s.closeCounted })
  return rows
}
