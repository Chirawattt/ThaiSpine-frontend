import type { OrderStatus, PayMethod, PaymentStatus } from '../types'

// ป้ายเดียวกันทุกหน้า (architecture ข้อ 6.1)
export const statusLabel: Record<OrderStatus, string> = {
  booked: 'จองแล้ว',
  in_service: 'กำลังนวด',
  completed: 'เสร็จสิ้น',
  no_show: 'ไม่มา',
  cancelled: 'ยกเลิก',
}

export const paymentLabel: Record<PaymentStatus, string> = {
  unpaid: 'ยังไม่ชำระ',
  partial: 'ชำระบางส่วน',
  paid: 'ชำระแล้ว',
  refunded: 'คืนเงินแล้ว',
}

export const methodLabel: Record<PayMethod, string> = {
  cash: 'เงินสด',
  transfer: 'เงินโอน',
  card: 'บัตร',
  ewallet: 'อีวอลเล็ต',
}

// สีประจำสถานะ ใช้ทั้งการ์ดในตารางคิวและจุดสีในแถบสรุป
export const statusDot: Partial<Record<OrderStatus, string>> = {
  booked: 'border-2 border-zinc-500 bg-white',
  in_service: 'bg-honey-500',
  completed: 'bg-leaf-600',
}
