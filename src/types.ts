// รูปร่างข้อมูลฝั่ง UI — ย่อจากโมเดลใน docs/architecture.md ข้อ 5 (เงินเป็นสตางค์, เวลาเป็นนาทีนับจากเที่ยงคืนของวันที่ดู)
export type OrderStatus = 'booked' | 'in_service' | 'completed' | 'no_show' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded'
export type PayMethod = 'cash' | 'transfer' | 'card' | 'ewallet'
export type ResourceKind = 'bed' | 'chair'

export interface Staff {
  id: string
  nickname: string
  type: 'ประจำ' | 'รายวัน' | 'ชั่วคราว'
  working: boolean
  queuePos: number | null
  photo?: string
}

export interface Bed {
  id: string
  name: string
  room: string
  kind: ResourceKind
}

export interface ServiceVariant {
  duration: number
  price: number
}

export interface Service {
  id: string
  name: string
  short: string
  variants: ServiceVariant[]
  bedKinds: ResourceKind[]
}

export interface Channel {
  id: string
  name: string
  kind: 'walkin' | 'booking' | 'agency'
}

export interface Item {
  id: string
  serviceId: string
  duration: number
  price: number
  start: number
  staffId: string | null
  bedId: string | null
  isRequest: boolean
}

export interface Guest {
  id: string
  name: string
  items: Item[]
}

export interface Payment {
  id: string
  method: PayMethod
  amount: number
  at: number
}

export interface Order {
  id: string
  orderNo: string
  /** วันที่ใช้บริการ YYYY-MM-DD (business_date) */
  date: string
  channelId: string
  agencyRef?: string
  phone?: string
  status: OrderStatus
  guests: Guest[]
  payments: Payment[]
  tip: number
  note?: string
  cancelReason?: string
}

export interface Shift {
  no: string
  openedAt: number
  counted: number
  cash: number
}
