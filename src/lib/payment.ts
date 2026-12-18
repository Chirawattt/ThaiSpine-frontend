import type { Order } from '../types'
import { paymentStatus } from './format'

/** เหตุผลที่ออเดอร์นี้รับเงินไม่ได้ (null = รับได้) */
export function payBlock(o: Order | undefined): string | null {
  if (!o) return 'ไม่พบออเดอร์'
  if (o.status === 'cancelled') return 'ออเดอร์นี้ยกเลิกแล้ว'
  if (o.status === 'no_show') return 'ลูกค้าไม่มา ออเดอร์นี้รับเงินไม่ได้'
  return paymentStatus(o) === 'paid' ? 'ออเดอร์นี้ชำระครบแล้ว' : null
}

/** ยอดที่กรอกใช้จ่ายแบบไหนได้: ครบ / บางส่วน / ไม่ได้ — ทิปใส่ได้เฉพาะตอนจ่ายครบ */
export function payKind(amounts: number[], due: number, tip: number): 'full' | 'partial' | null {
  if (tip < 0 || amounts.some((a) => a < 0)) return null
  const sum = amounts.reduce((s, a) => s + a, 0)
  if (sum === due) return 'full'
  return tip === 0 && sum > 0 && sum < due ? 'partial' : null
}
