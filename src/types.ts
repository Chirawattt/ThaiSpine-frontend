// รูปร่างข้อมูลฝั่ง UI — ย่อจากโมเดลใน docs/architecture.md ข้อ 5 (เงินเป็นสตางค์, เวลาเป็นนาทีนับจากเที่ยงคืนของวันที่ดู)
export type OrderStatus = 'booked' | 'in_service' | 'completed' | 'no_show' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded'
export type PayMethod = 'cash' | 'transfer' | 'card' | 'ewallet'
export type ResourceKind = 'bed' | 'chair'

/** ประเภทหมอ — ประกันมือ/ค่ารีเควสตั้งที่ประเภท (architecture 5.6 staff_types) */
export interface StaffType {
  id: string
  name: string
  /** ค่ารีเควสต่อครั้งที่ลูกค้าขอหมอ (สตางค์) จ่ายให้หมอเพิ่มจากค่ามือ */
  requestFee: number
  /** ประกันมือต่อวัน (สตางค์) — ได้อย่างน้อยเท่านี้ในวันที่มีงาน */
  guarantee: number
}

export interface Staff {
  id: string
  nickname: string
  typeId: string
  /** เข้างานวันนี้อยู่ไหม (หน้าเข้างาน) */
  working: boolean
  queuePos: number | null
  photo?: string
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
  gender?: Gender
  /** วันที่ทำงานประจำสัปดาห์: 0 = จันทร์ … 6 = อาทิตย์ */
  workDays: number[]
  /** บริการที่ทำได้ — ไม่มี = ทำได้ทุกบริการ */
  serviceIds?: string[]
  /** false = พักงานหรือเลิกจ้าง (ไม่ขึ้นตารางคิว/เข้างาน/จอง แต่ยังมีประวัติและค่ามือค้างได้) */
  active: boolean
}

export interface Floor {
  id: string
  name: string
  active: boolean
}

export interface Room {
  id: string
  floorId: string
  name: string
  /** รหัสย่อห้อง */
  code: string
  /** สีป้ายห้อง (hex) ว่าง = ไม่ใส่สี */
  color: string
  /** ห้องส่วนตัว — ตอนนี้แสดงป้ายเฉยๆ ยังไม่มีกฎการจองที่อ่านค่านี้ */
  private: boolean
  active: boolean
}

export interface Bed {
  id: string
  roomId: string
  name: string
  /** รหัสย่อเตียง */
  code: string
  kind: ResourceKind
  active: boolean
}

export interface ServiceVariant {
  duration: number
  price: number
  /** ต้นทุนต่อรอบ (สตางค์) — เก็บไว้ ยังไม่มีรายงานกำไรที่อ่านค่านี้ */
  cost: number
  /** ค่ามือหมอต่อรอบ (สตางค์) เท่ากันทุกคน — architecture 5.6 commission_rules scope 'all' */
  commission: number
}

/** ค่ามือคิดแบบไหน: เท่ากันทุกคน (ใช้ค่ามือในบริการ) / ตามประเภทหมอ / รายคน */
export type CommissionMode = 'all' | 'type' | 'staff'

/** rates: คีย์ `บริการ|นาที|รหัสประเภทหรือหมอ` → ค่ามือ (สตางค์); ไม่มีคีย์ = ใช้ค่ามือของบริการ. เก็บของทั้งสองแบบไว้ สลับโหมดแล้วค่าไม่หาย */
export interface CommissionRules {
  mode: CommissionMode
  rates: Record<string, number>
}

export interface ServiceGroup {
  id: string
  name: string
  active: boolean
}

export interface Service {
  id: string
  groupId: string
  name: string
  short: string
  nameEn: string
  variants: ServiceVariant[]
  bedKinds: ResourceKind[]
  /** ปิด = ไม่โผล่ตอนจอง แต่ออเดอร์เก่ายังอ่านชื่อ/ค่ามือได้ */
  active: boolean
}

export interface AddonOption {
  id: string
  name: string
  price: number
  /** ค่ามือที่บวกเพิ่มให้หมอเมื่อขายตัวเลือกนี้ (สตางค์) */
  commission: number
}

/** บริการเสริม เช่น ยาหม่อง — ผูกกับกลุ่มบริการที่ขายพ่วงได้ */
export interface Addon {
  id: string
  name: string
  groupIds: string[]
  options: AddonOption[]
  active: boolean
}

export interface ProductGroup {
  id: string
  name: string
}

export interface Product {
  id: string
  groupId: string
  name: string
  barcode: string
  price: number
  cost: number
  /** จำนวนคงเหลือ — shortcut: แก้ตัวเลขตรง ๆ ยังไม่มีประวัติเข้า/ออกสต็อก (architecture stock_movements) */
  stock: number
  active: boolean
}

export interface Channel {
  id: string
  name: string
  kind: 'walkin' | 'booking' | 'agency'
  /** ปิด = ไม่ขึ้นให้เลือกตอนจองใหม่ ออเดอร์เก่ายังอ่านชื่อได้ */
  active: boolean
  /** เฉพาะ agency: ค่าคอมมิชชันที่จ่ายเอเจนซี่ (%) และวันที่จ่ายของเดือน (1–31) — เก็บไว้ ยังไม่มีรายงานอ่านค่านี้ */
  commission?: number
  payDay?: number
}

/** ช่องทางย่อยของการรับเงิน (ยี่ห้อบัตร / บัญชีโอน / อีวอลเล็ต) — เงินสดไม่มีช่องทางย่อย */
export interface PayChannel {
  id: string
  method: Exclude<PayMethod, 'cash'>
  name: string
  active: boolean
  /** data URL ของโลโก้ (บัตร/อีวอลเล็ต) */
  logo?: string
  /** เฉพาะเงินโอน */
  bank?: string
  accountName?: string
  accountNo?: string
  promptPay?: string
}

/** บริการเสริมที่ลูกค้าเลือกกับรายการนี้ — เก็บชื่อ/ราคา/ค่ามือ ณ ตอนจอง (แก้หรือลบในตั้งค่าทีหลังไม่กระทบออเดอร์เก่า) */
export interface ItemAddon {
  id: string
  addonId: string
  optionId: string
  name: string
  price: number
  /** ค่ามือที่บวกให้หมอเจ้าของรายการ */
  commission: number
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
  addons?: ItemAddon[]
}

export interface Guest {
  id: string
  name: string
  /** order_guests.customer_id — ลูกค้า walk-in ที่ไม่ได้บันทึกจะไม่มี */
  customerId?: string
  items: Item[]
}

/** สินค้าที่ขายในออเดอร์ — เก็บชื่อ/ราคา ณ ตอนขาย (ใบเสร็จไม่เปลี่ยนตามราคาปัจจุบัน) */
export interface ProductLine {
  id: string
  productId: string
  name: string
  qty: number
  /** ราคาต่อชิ้น (สตางค์) */
  price: number
}

export interface Promotion {
  id: string
  name: string
  kind: 'pct' | 'amount'
  /** pct = เปอร์เซ็นต์ (1–100) · amount = สตางค์ */
  value: number
  /** ใช้ได้ตั้งแต่-ถึงวันที่ (รวมทั้งสองวัน) YYYY-MM-DD */
  from: string
  to: string
  active: boolean
}

/** ส่วนลดโปรโมชั่นที่ใช้กับออเดอร์ — เก็บชื่อและยอดที่ลด ณ ตอนชำระ (แก้/ลบโปรทีหลังไม่กระทบออเดอร์เก่า) */
export interface OrderDiscount {
  promotionId?: string
  /** แพ็กเกจ/วอเชอร์ส่วนลด % (ใช้แทนโปรโมชั่น) */
  packageId?: string
  voucherId?: string
  name: string
  amount: number
}

/** ขายแพ็กเกจ (ออเดอร์ไม่มีคิว) — เก็บชื่อ/ราคา ณ ตอนขาย */
export interface PackageSale {
  packageId: string
  customerId: string
  customerName: string
  name: string
  price: number
}

/** ตัดแพ็กเกจ/วอเชอร์จ่ายรายการในบิล — ไม่ใช่เงินใหม่ จึงแยกจาก payments */
export interface Redemption {
  id: string
  packageId?: string
  voucherId?: string
  /** วอเชอร์แจกฟรี: รายงานนับเป็นส่วนลด ไม่ใช่เงินที่รับไว้ก่อน */
  free?: boolean
  itemId: string
  name: string
  /** มูลค่าบิลที่แพ็กเกจจ่ายแทน (สตางค์) */
  amount: number
  /** ที่หักจากแพ็กเกจ: สตางค์ / ครั้ง / นาที ตามประเภท */
  cut: number
}

/** ขายวอเชอร์ (ออเดอร์ไม่มีคิว) — price = ราคาต่อการขาย 1 ครั้ง */
export interface VoucherSale {
  campaignId: string
  name: string
  price: number
  codes: string[]
}

/** โค้ดวอเชอร์ 1 ใบ (ใครถือก็ใช้ได้) — เงื่อนไขคัดลอกจากแคมเปญตอนออกโค้ด; left: cash = สตางค์, times = ครั้ง, percent = 1 */
export interface Voucher {
  id: string
  campaignId: string
  code: string
  name: string
  kind: VoucherKind
  total: number
  left: number
  /** YYYY-MM-DD ช่วงที่ใช้ได้ */
  startsAt: string
  expiresAt: string
  /** โค้ดแจกฟรี */
  free?: boolean
  /** ไม่มี = ใช้ได้ทั้งหมด, [] = ใช้ไม่ได้ */
  serviceIds?: string[]
  productIds?: string[]
}

export interface Payment {
  /** วันที่ลงรับเงิน (จาก server) — อาจต่างจากวันนัด */
  date?: string
  id: string
  method: PayMethod
  /** ช่องทางย่อยที่เลือก (PayChannel.id) — ว่าง = ไม่ได้ระบุ */
  channelId?: string
  /** ติดลบ = คืนเงิน */
  amount: number
  at: number
}

/** การคืนเงินทั้งออเดอร์หนึ่งครั้ง (จาก server) */
export interface Refund {
  id: string
  /** ใบเสร็จที่ถูกยกเลิก — ไม่มี = ตอนคืนยังจ่ายไม่ครบ */
  receiptNo?: string
  /** ยอดที่คืน รวมทิป */
  amount: number
  reason: string
  date: string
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
  /** ผู้ซื้อของบิลขายสินค้า — ไม่ใช่ guests เพราะ guests = คนที่มาใช้บริการ */
  buyer?: { customerId?: string; name: string }
  /** ขายสินค้าอย่างเดียว = guests ว่าง + มี products */
  guests: Guest[]
  products?: ProductLine[]
  /** เวลาขาย/ปิดบิล (นาทีจากเที่ยงคืน) — บิลที่ไม่มีรายการชำระ (ตัดเต็มจำนวน) ไม่มีเวลาให้อ่านจากที่อื่น */
  soldAt?: number
  discount?: OrderDiscount
  packageSale?: PackageSale
  voucherSale?: VoucherSale
  redemptions?: Redemption[]
  payments: Payment[]
  tip: number
  note?: string
  /** หมายเหตุตอนรับเงิน */
  payNote?: string
  /** เลขใบเสร็จ — ออกเมื่อจ่ายครบ */
  receiptNo?: string
  cancelReason?: string
  refunds?: Refund[]
}

/** in/out = กรอกเอง · order = เงินสดจากออเดอร์ (อัตโนมัติ) · tip = จ่าย/คืนทิปหมอ (อัตโนมัติ) · refund = เงินสดคืนลูกค้า (อัตโนมัติ) */
export type CashKind = 'in' | 'out' | 'order' | 'tip' | 'refund'
export interface CashEntry {
  id: string
  kind: CashKind
  category: string
  /** สตางค์: + เข้า / − ออก */
  amount: number
  note: string
  /** นาทีจากเที่ยงคืน */
  at: number
}

// architecture 5.12 — ยอดในลิ้นชัก = counted + ผลรวม entries (ไม่เก็บยอดสะสม)
export interface Shift {
  no: string
  /** YYYY-MM-DD */
  date: string
  openedAt: number
  /** ยอดที่นับได้ตอนเปิดกะ */
  counted: number
  openNote?: string
  entries: CashEntry[]
  closedAt?: number
  closeExpected?: number
  closeCounted?: number
  closeNote?: string
}

export type Gender = 'female' | 'male' | 'other'

export interface CustomerNote {
  text: string
  /** YYYY-MM-DD */
  at: string
}

// architecture 5.7 — ยอดซื้อ/จำนวนครั้ง/มาล่าสุด คำนวณจากออเดอร์ (ฝั่ง backend จะ cache ไว้)
/** ตัวเลือกของลูกค้าที่ร้านตั้งเอง (สัญชาติ/อาชีพ) — ลูกค้าเก็บเป็นชื่อ ปิดใช้งาน = ไม่ขึ้นให้เลือกใหม่ แต่ลูกค้าเดิมยังเห็นค่าเดิม */
export interface CustomerOption {
  id: string
  name: string
  active: boolean
}

export type OptionKind = 'nationality' | 'occupation'

export interface Customer {
  id: string
  memberCode: string
  nickname: string
  phone?: string
  firstName?: string
  lastName?: string
  gender?: Gender
  ageRange?: string
  nationality?: string
  /** YYYY-MM-DD */
  birthday?: string
  occupation?: string
  email?: string
  taxId?: string
  address?: string
  lineId?: string
  /** ความต้องการพิเศษ ใหม่สุดอยู่ท้าย */
  notes: CustomerNote[]
  /** YYYY-MM-DD */
  createdAt: string
}

/**
 * แพ็กเกจที่ลูกค้าซื้อไว้ — หน่วยของ total/left ขึ้นกับประเภท:
 * cash = แทนเงินสด (สตางค์), times = จำนวนครั้ง, hours = ชั่วโมงบริการ (นาที), percent = ส่วนลด % (total = เปอร์เซ็นต์, left = ครั้งที่ใช้ได้เหลือ)
 */
export type PackageKind = 'cash' | 'times' | 'hours' | 'percent'
/** ขอบเขตการใช้: ทุกอัน / เฉพาะที่เลือก / ใช้ไม่ได้เลย (none ใช้กับวอเชอร์เท่านั้น) */
export interface Scope {
  mode: 'all' | 'some' | 'none'
  ids: string[]
}

/** แผนแพ็กเกจที่ร้านตั้งขาย — value: cash = สตางค์, times = ครั้ง, hours = นาที, percent = % (uses = ใช้ส่วนลดได้กี่ครั้ง) */
export interface PackagePlan {
  id: string
  name: string
  kind: PackageKind
  /** ราคาขาย (สตางค์) */
  price: number
  value: number
  uses?: number
  validityDays: number
  services: Scope
  active: boolean
}

/** แคมเปญวอเชอร์: sale = ขายโค้ดให้ลูกค้า, giveaway = แจกฟรี (value: cash = สตางค์, times = ครั้ง, percent = %) */
export type VoucherKind = Exclude<PackageKind, 'hours'>
export interface VoucherCampaign {
  id: string
  name: string
  purpose: 'sale' | 'giveaway'
  kind: VoucherKind
  value: number
  /** คำนำหน้าโค้ด 1–5 ตัว (A–Z, 0–9) */
  prefix: string
  services: Scope
  products: Scope
  active: boolean
  /** เฉพาะ sale */
  price: number
  codesPerSale: number
  validityDays: number
  /** เฉพาะ giveaway: ช่วงวันที่ใช้ได้ + จำนวนสิทธิ์ที่แจก */
  from: string
  to: string
  quota: number
}

export interface CustomerPackage {
  id: string
  customerId: string
  name: string
  kind: PackageKind
  /** แผนที่ซื้อมา */
  planId?: string
  /** บริการที่ใช้ได้ (คัดลอกจากแผนตอนขาย) — ไม่มี = ทุกบริการ */
  serviceIds?: string[]
  total: number
  left: number
  /** YYYY-MM-DD */
  boughtAt: string
  /** YYYY-MM-DD */
  expiresAt: string
}

/** ค่ามือของหมอหนึ่งคนหนึ่งวัน — server คิด (GET /wages) */
export interface WageDay {
  staffId: string
  date: string
  attended: boolean
  guarantee: number
  /** ค่าบริการ + บริการเสริม */
  commission: number
  /** เติมให้ถึงประกันมือ */
  topup: number
  requestFee: number
  payable: number
  /** เคลียร์ไปแล้ว — ค้างจ่าย = payable - paid (ติดลบได้) */
  paid: number
  items: { id: string; serviceId: string; duration: number; start: number; isRequest: boolean; commission: number; addons: string[] }[]
}

export interface WageClear {
  id: string
  staffId: string
  /** เคลียร์ถึงวันที่ YYYY-MM-DD */
  until: string
  total: number
  /** วันและเวลาที่กดเคลียร์ */
  date: string
  at: number
  by: string
  voided: boolean
  days: { date: string; amount: number }[]
}

export interface Wages {
  days: WageDay[]
  clears: WageClear[]
  /** งานที่ยังไม่มีใครได้ค่ามือ: ยังไม่เริ่ม/ยังไม่จ่าย หรือไม่ได้ระบุหมอ (staffId = null) */
  open: { staffId: string | null; date: string; orderNo: string }[]
}

/** ตั้งค่าทั่วไป — ชื่อและค่าตรงกับ stores.settings ใน architecture 5.2.1 */
export interface AppSettings {
  /** actual = เวลากดชำระจริง · booking = ถ้าชำระก่อนเวลาจองใช้เวลาจริง เลยเวลาจองแล้วใช้เวลาจอง */
  paymentTime: 'actual' | 'booking'
  boardView: 'staff' | 'bed'
  requireGender: boolean
  /** จองผ่านเอเจนซี่ต้องกรอกรหัสอ้างอิง */
  requireAgencyRef: boolean
  /** ชำระด้วยบัตรต้องเลือกยี่ห้อบัตร (เมื่อร้านตั้งยี่ห้อไว้) */
  requireCardType: boolean
}

/** ตั้งค่าใบเสร็จ/ใบกำกับภาษี — ใช้ทั้งตัวอย่างในหน้าตั้งค่าและตอนพิมพ์จริง */
export interface ReceiptSettings {
  nameTh: string
  addressTh: string
  nameEn: string
  addressEn: string
  phone: string
  /** เลขประจำตัวผู้เสียภาษี 13 หลัก (ว่างได้ถ้าเป็นใบเสร็จธรรมดา) */
  taxId: string
  /** data URL ของโลโก้ ('' = ไม่มี) */
  logo: string
  kind: 'receipt' | 'taxInvoice'
  lang: 'th' | 'en'
  group: 'item' | 'customer'
  nameMode: 'nickname' | 'real'
  customerInfo: 'none' | 'name' | 'gender'
  packageMode: 'summary' | 'split'
  voucherMode: 'summary' | 'split'
  showPayments: boolean
  showPosId: boolean
  showNote: boolean
  showSignature: boolean
}

export interface StoreInfo {
  /** Store ID แก้ไม่ได้ */
  code: string
  name: string
  branch: string
  email: string
  phone: string
  facebook: string
  lineId: string
  address: string
}

/** เวลาเปิด-ปิดต่อวัน (นาทีจากเที่ยงคืน, ปิดเที่ยงคืน = 1440) */
export interface DayHours {
  open: boolean
  from: number
  to: number
}

export interface Shop {
  info: StoreInfo
  /** index = วันในสัปดาห์ 0 = อาทิตย์ */
  hours: DayHours[]
}

export type Role = 'owner' | 'manager' | 'staff'

/** ผู้มีสิทธิ์เข้าใช้ระบบ (คนละอย่างกับ Staff = หมอนวด) — ยังไม่มีผลปิดกั้นหน้าใด */
export interface User {
  id: string
  userId: string
  firstName: string
  lastName: string
  email: string
  phone: string
  role: Role
  active: boolean
  /** data URL */
  photo?: string
  // server ไม่ส่งค่ารหัสกลับมา บอกแค่ว่าตั้งแล้ว
  passwordSet: boolean
  pinSet: boolean
}
