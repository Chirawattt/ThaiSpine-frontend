// state จำลองในหน่วยความจำ ให้ลองกดใช้งาน UI ได้ (รีเฟรชแล้วหาย) — shortcut: แทนด้วย TanStack Query + API เมื่อทำ backend
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { api, ApiError, errorText } from '../lib/api'
import { busySpans, overlaps } from '../lib/booking'
import { addDays, canEditAddons, DAY_END, DAY_START, hhmm, nowMinutes, orderTotal, paidAmount, todayISO } from '../lib/format'
import { drawerCash } from '../lib/cashier'
import { promoAmount, promoLive } from '../lib/promotion'
import { samePhone } from '../lib/customer'
import { bedLive, kindName } from '../lib/room'
import { canDo, worksOn } from '../lib/staff'
import { isVoucher, issueVouchers, percentOff, redeem, walletLive, type RedeemPick } from '../lib/package'
import { payBlock } from '../lib/payment'
import { userErrors, userGuard } from '../lib/user'
import type { User, AppSettings, Channel, PayChannel, ReceiptSettings, Bed, CustomerOption, OptionKind, CommissionRules, Floor, Room, CashEntry, Customer, Item, ItemAddon, Addon, Order, Payment, PackagePlan, Product, ProductGroup, Promotion, Service, ServiceGroup, Shift, Shop, Staff, StaffType, VoucherCampaign, WageClear, CustomerPackage, Voucher, Redemption } from '../types'
import * as mock from './data'

const upsert = <T extends { id: string }>(all: T[], x: T) => (all.some((y) => y.id === x.id) ? all.map((y) => (y.id === x.id ? x : y)) : [...all, x])

/** ผลการขาย: เลขออเดอร์ที่สร้าง หรือข้อความที่ขายไม่ได้ */
type SaleResult = { orderId: string } | { error: string }

type NewPayment = Omit<Payment, 'id' | 'at'>
export type Secrets = { password?: string; pin?: string }
/** discountId = โปรโมชั่น หรือแพ็กเกจ/โค้ดส่วนลด % (ครั้งเดียวต่อออเดอร์) · picks = ตัดรายการไหนจากแพ็กเกจ/โค้ด (ใช้พร้อมส่วนลดไม่ได้) */
type WalletUse = { discountId?: string; picks?: RedeemPick[] }
export type NewCustomer = Omit<Customer, 'id' | 'memberCode' | 'createdAt'>
export type NewCash = Pick<CashEntry, 'category' | 'note'> & { amount: number }
export type MovePatch = Partial<Pick<Item, 'start' | 'staffId' | 'bedId' | 'isRequest'>>

interface Store {
  orders: Order[]
  staff: Staff[]
  customers: Customer[]
  /** คืน id ลูกค้าใหม่ หรือข้อความเหตุผลถ้าบันทึกไม่ได้ */
  addCustomer: (c: NewCustomer) => { id: string } | { error: string }
  updateCustomer: (id: string, patch: Partial<NewCustomer>) => string | null
  addCustomerNote: (id: string, text: string) => void
  /** กะที่เปิดอยู่ */
  shift: Shift | null
  /** กะที่ปิดแล้ว เก่าสุดก่อน */
  shifts: Shift[]
  /** ยอดนับตอนปิดกะล่าสุด = ยอดคาดหวังตอนเปิดกะถัดไป */
  lastClose: number
  cashCategories: { in: string[]; out: string[] }
  /** นำเงินเข้า/ออกลิ้นชัก — amount เป็นจำนวนบวกเสมอ */
  addCash: (kind: 'in' | 'out', c: NewCash) => void
  closeShift: (counted: number, note: string) => void
  /** รอบเคลียร์ค่ามือ ใหม่สุดอยู่ท้าย */
  wageClears: WageClear[]
  clearWages: (c: Pick<WageClear, 'staffId' | 'until' | 'total' | 'keys'>) => void
  settings: AppSettings
  saveSettings: (s: AppSettings) => void
  receipt: ReceiptSettings
  saveReceipt: (s: ReceiptSettings) => void
  shop: Shop
  saveShop: (s: Shop) => void
  /** เรียงตามลำดับแสดงผล — กลุ่มเรียงใน serviceGroups, บริการเรียงในกลุ่มตามลำดับใน services */
  serviceGroups: ServiceGroup[]
  services: Service[]
  /** เพิ่ม/แก้บริการ (id เดิม = แก้) — คืนข้อความเหตุผลถ้าบันทึกไม่ได้ */
  saveService: (s: Service) => string | null
  deleteService: (id: string) => string | null
  /** เลื่อนขึ้น/ลงภายในกลุ่มเดียวกัน */
  moveService: (id: string, dir: -1 | 1) => void
  saveGroup: (g: ServiceGroup) => string | null
  deleteGroup: (id: string) => string | null
  moveGroup: (id: string, dir: -1 | 1) => void
  promotions: Promotion[]
  packagePlans: PackagePlan[]
  customerPackages: CustomerPackage[]
  /** ขายแพ็กเกจให้ลูกค้า: ออเดอร์ขายที่ชำระแล้ว + แพ็กเกจของลูกค้า + เงินสดเข้าลิ้นชัก — คืนข้อความถ้าทำไม่ได้ */
  sellPackage: (planId: string, customerId: string, payments: NewPayment[], info?: Pick<Order, 'phone' | 'note' | 'payNote'>) => SaleResult
  savePackagePlan: (p: PackagePlan) => void
  deletePackagePlan: (id: string) => string | null
  voucherCampaigns: VoucherCampaign[]
  /** แคมเปญแจก: ออกโค้ดให้ครบจำนวนสิทธิ์ตอนบันทึก */
  saveVoucherCampaign: (v: VoucherCampaign) => void
  deleteVoucherCampaign: (id: string) => string | null
  vouchers: Voucher[]
  /** ขายวอเชอร์: ออกโค้ด + ออเดอร์ขายที่ชำระแล้ว + เงินสดเข้าลิ้นชัก */
  sellVoucher: (campaignId: string, payments: NewPayment[], info?: Pick<Order, 'buyer' | 'phone' | 'note' | 'payNote'>) => SaleResult
  savePromotion: (p: Promotion) => void
  deletePromotion: (id: string) => void
  addons: Addon[]
  saveAddon: (a: Addon) => void
  deleteAddon: (id: string) => void
  productGroups: ProductGroup[]
  products: Product[]
  saveProduct: (p: Product) => void
  deleteProduct: (id: string) => string | null
  /** ขายสินค้าอย่างเดียว: สร้างออเดอร์ที่ชำระแล้ว + ตัดสต็อก + เงินสดเข้าลิ้นชัก — คืนข้อความถ้าทำไม่ได้ */
  sellProducts: (lines: { productId: string; qty: number }[], payments: NewPayment[], use?: WalletUse, info?: Pick<Order, 'buyer' | 'phone' | 'note' | 'payNote'>) => SaleResult
  saveProductGroup: (g: ProductGroup) => string | null
  deleteProductGroup: (id: string) => string | null
  shiftPrompt: (() => void) | null
  /** คืนข้อความเหตุผลถ้าหมอในออเดอร์รับไม่ได้ (พักงาน/ทำบริการนี้ไม่ได้) */
  addOrder: (o: Omit<Order, 'id' | 'orderNo'>) => { id: string } | { error: string }
  updateOrder: (id: string, patch: Partial<Order>) => void
  pay: (id: string, payments: NewPayment[], tip: number, use?: WalletUse, note?: string) => string | null
  setStaff: (s: Staff[]) => void
  /** ผู้มีสิทธิ์เข้าใช้ระบบ (รวมที่พักงาน) — จาก API */
  users: User[]
  /** '' = ยังไม่ล็อกอิน · null = กำลังถาม server */
  currentUserId: string | null
  /** คืนข้อความเหตุผลถ้าเข้าไม่ได้ */
  login: (identifier: string, password: string, remember: boolean) => Promise<string | null>
  logout: () => void
  /** secrets = รหัสที่ตั้งใหม่ (บังคับตอนสร้าง) */
  saveUser: (u: User, secrets?: Secrets) => Promise<string | null>
  deleteUser: (id: string) => Promise<string | null>
  /** ช่องทางการจอง (รวมที่ปิดใช้งาน) — walkin เป็นช่องทางประจำร้าน แก้/ลบไม่ได้ */
  channels: Channel[]
  saveChannel: (c: Channel) => string | null
  deleteChannel: (id: string) => string | null
  /** ช่องทางย่อยของการรับเงิน: ยี่ห้อบัตร / บัญชีโอน / อีวอลเล็ต (รวมที่ปิดใช้งาน) */
  payChannels: PayChannel[]
  savePayChannel: (p: PayChannel) => string | null
  deletePayChannel: (id: string) => string | null
  /** สัญชาติ/อาชีพที่ร้านตั้งไว้ (รวมที่ปิดใช้งาน) */
  nationalities: CustomerOption[]
  occupations: CustomerOption[]
  /** เพิ่ม/แก้ (id เดิม = แก้ — เปลี่ยนชื่อแล้วลูกค้าที่ใช้ชื่อเดิมเปลี่ยนตาม) · ลบได้เฉพาะที่ไม่มีลูกค้าใช้ */
  saveCustomerOption: (kind: OptionKind, o: CustomerOption) => string | null
  deleteCustomerOption: (kind: OptionKind, id: string) => string | null
  floors: Floor[]
  rooms: Room[]
  beds: Bed[]
  /** แถวเตียงบนตารางคิววันนั้น: เตียงที่ใช้งานได้ + เตียงที่ปิดไปแล้วแต่วันนั้นยังมีคิว (คิวไม่หาย) */
  bedsOnDate: (date: string) => Bed[]
  /** เตียง/เก้าอี้ที่เลือกให้บริการนี้ได้: ใช้งานได้ + ชนิดตรงกับบริการ (keepId = ที่เลือกอยู่ ไม่ตัดทิ้ง) */
  bedsFor: (serviceId: string, keepId?: string | null) => Bed[]
  /** บันทึกชั้น/ห้อง/เตียง (id เดิม = แก้) และลบ — คืนข้อความเหตุผลถ้าทำไม่ได้ */
  saveFloor: (f: Floor) => string | null
  deleteFloor: (id: string) => string | null
  saveRoom: (r: Room) => string | null
  deleteRoom: (id: string) => string | null
  saveBed: (b: Bed) => string | null
  deleteBed: (id: string) => string | null
  staffTypes: StaffType[]
  commissionRules: CommissionRules
  /** บันทึกหน้า "ค่ามือหมอนวด": กติกา + ค่ามือตั้งต้นของแต่ละช่วงเวลา (คีย์ `บริการ|นาที`) */
  saveCommission: (rules: CommissionRules, base: Record<string, number>) => void
  /** เพิ่ม/แก้หมอ (id เดิม = แก้) — คืนข้อความเหตุผลถ้าบันทึกไม่ได้ */
  saveStaff: (s: Staff) => string | null
  /** ลบได้เฉพาะหมอที่ไม่มีประวัติงานเลย ไม่งั้นให้ย้ายไปพักงาน */
  deleteStaff: (id: string) => string | null
  saveStaffType: (t: StaffType) => string | null
  deleteStaffType: (id: string) => string | null
  openShift: (counted: number, note: string) => void
  /** ทำ fn ถ้ากะเปิดอยู่ ไม่งั้นเปิดหน้าต่างเปิดกะก่อน แล้วค่อยทำ */
  withShift: (fn: () => void) => void
  cancelShiftPrompt: () => void
  isFree: (kind: 'staffId' | 'bedId', id: string, date: string, start: number, end: number, ignoreItemId?: string) => boolean
  /** แถวหมอบนตารางคิววันนั้น: วันนี้ = คนที่เข้างาน เรียงตามคิว · วันอื่น = หมอที่วันนั้นเป็นวันทำงาน + หมอที่มีคิวอยู่แล้ว (คิวไม่หาย) */
  staffOnDate: (date: string) => Staff[]
  /** หมอที่เลือกให้รับบริการนี้ได้ตอนจอง/ย้าย: อยู่ในตารางวันนั้น + ทำบริการนี้ได้ (keepId = หมอที่เลือกอยู่ ไม่ตัดทิ้ง) */
  staffFor: (date: string, serviceId: string, keepId?: string | null) => Staff[]
  /** ย้ายเวลา/หมอ/เตียงของรายการ — คืนข้อความเหตุผลถ้าย้ายไม่ได้ */
  moveItem: (orderId: string, itemId: string, patch: MovePatch) => string | null
  /** แก้บริการเสริมของรายการ — ทำได้ก่อนรับเงินก้อนแรก (canEditAddons) */
  setItemAddons: (orderId: string, itemId: string, addons: ItemAddon[]) => string | null
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState(mock.orders)
  const [staff, setStaff] = useState(mock.staff)
  const [staffTypes, setStaffTypes] = useState(mock.staffTypes)
  const [floors, setFloors] = useState(mock.floors)
  const [nationalities, setNationalities] = useState(mock.nationalities)
  const [channels, setChannels] = useState(mock.channels)
  const [users, setUsers] = useState<User[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [payChannels, setPayChannels] = useState(mock.payChannels)
  const [occupations, setOccupations] = useState(mock.occupations)
  const [rooms, setRooms] = useState(mock.rooms)
  const [beds, setBeds] = useState(mock.beds)
  const [commissionRules, setCommissionRules] = useState<CommissionRules>({ mode: 'all', rates: {} })
  const [customers, setCustomers] = useState(mock.customers)
  const [shift, setShift] = useState<Shift | null>(null)
  const [shifts, setShifts] = useState(mock.pastShifts)
  const [cashCategories, setCashCategories] = useState({ in: ['นำเงินเข้า'], out: ['นำเงินออก', 'ซื้อของเข้าร้าน', 'ค่าไฟ'] })
  const [wageClears, setWageClears] = useState<WageClear[]>([])
  const [settings, saveSettings] = useState(mock.defaultSettings)
  const [shop, saveShop] = useState(mock.defaultShop)
  const [receipt, saveReceipt] = useState(mock.defaultReceipt)
  const [services, setServices] = useState(mock.services)
  const [serviceGroups, setGroups] = useState(mock.serviceGroups)
  const [addons, setAddons] = useState(mock.addons)
  const [promotions, setPromotions] = useState(mock.promotions)
  const [packagePlans, setPlans] = useState(mock.packagePlans)
  const [voucherCampaigns, setCampaigns] = useState(mock.voucherCampaigns)
  const [customerPackages, setCustomerPackages] = useState(mock.customerPackages)
  const [vouchers, setVouchers] = useState(mock.vouchers)
  const [productGroups, setProductGroups] = useState(mock.productGroups)
  const [products, setProducts] = useState(mock.products)
  const [shiftPrompt, setShiftPrompt] = useState<(() => void) | null>(null)

  // ออเดอร์ขาย (ไม่มีคิว) ที่รับเงินแล้ว + เงินสดเข้าลิ้นชัก
  const createSale = (extra: Partial<Order>, payments: NewPayment[], category: string) => {
    const date = todayISO()
    const at = nowMinutes()
    const id = Date.now()
    const orderNo = mock.orderNoFor(date, orders.filter((o) => o.date === date).length + 1)
    setOrders((all) => [
      ...all,
      { id: `o${id}`, orderNo, date, channelId: 'walkin', status: 'completed', guests: [], tip: 0, soldAt: at, payments: payments.map((x, i) => ({ ...x, id: `p${id}${i}`, at })), ...extra },
    ])
    const cashIn = payments.filter((x) => x.method === 'cash').reduce((s, x) => s + x.amount, 0)
    if (cashIn > 0) setShift((s) => (s ? { ...s, entries: [...s.entries, { id: `e${id}s`, kind: 'order', category, amount: cashIn, note: `#${orderNo}`, at }] } : s))
    return `o${id}`
  }

  // ปิดแคมเปญ = โค้ดของแคมเปญนั้นใช้ไม่ได้
  const activeVouchers = () => vouchers.filter((v) => voucherCampaigns.find((c) => c.id === v.campaignId)?.active)

  /** หมอคนนี้รับบริการนี้ไม่ได้เพราะอะไร (พักงาน/ไม่ถนัด) — ว่าง = รับได้ */
  const staffBlock = (staffId: string, serviceId: string) => {
    const s = staff.find((x) => x.id === staffId)
    if (!s) return 'ไม่พบหมอนวด'
    if (!s.active) return `${s.nickname} พักงานหรือเลิกจ้างแล้ว`
    if (!canDo(s, serviceId)) return `${s.nickname} ทำบริการ ${services.find((x) => x.id === serviceId)?.name ?? ''} ไม่ได้`
    return ''
  }

  /** เตียงนี้ใช้กับบริการนี้ไม่ได้เพราะอะไร (ปิดใช้งาน/ชนิดไม่ตรง) — ว่าง = ได้ */
  const bedBlock = (bedId: string, serviceId: string) => {
    const b = beds.find((x) => x.id === bedId)
    if (!b) return 'ไม่พบเตียง'
    if (!bedLive(b, rooms, floors)) return `${kindName(b.kind)} ${b.name} ปิดใช้งานอยู่`
    const svc = services.find((x) => x.id === serviceId)
    if (svc && !svc.bedKinds.includes(b.kind)) return `${svc.name} ใช้${kindName(b.kind)} ${b.name} ไม่ได้`
    return ''
  }

  /** คิวล่วงหน้า (จอง/กำลังนวด ตั้งแต่วันนี้) ที่ใช้เตียงในรายการนี้ */
  const upcomingOnBeds = (bedIds: string[]) => {
    const today = todayISO()
    return orders.filter((o) => o.date >= today && (o.status === 'booked' || o.status === 'in_service')).flatMap((o) => o.guests.flatMap((g) => g.items)).filter((i) => i.bedId && bedIds.includes(i.bedId))
  }
  const bedsOfRoom = (roomId: string) => beds.filter((b) => b.roomId === roomId).map((b) => b.id)
  const bedsOfFloor = (floorId: string) => rooms.filter((r) => r.floorId === floorId).flatMap((r) => bedsOfRoom(r.id))

  /** ตรวจซ้ำฝั่ง store ว่าใช้แพ็กเกจ/โค้ด/ส่วนลดนี้กับบิลนี้ได้จริง */
  const applyUse = (order: Order, use: WalletUse) => {
    const wallets = [...customerPackages, ...activeVouchers()]
    const picks = use.picks ?? []
    const used = redeem(order, wallets, picks)
    if (used.length !== picks.length) return { error: 'ตัดแพ็กเกจ/วอเชอร์ไม่ได้ ตรวจยอดคงเหลือหรือวันหมดอายุ' }
    let discount: Order['discount']
    if (use.discountId) {
      const base = orderTotal(order)
      const promo = promotions.find((p) => p.id === use.discountId && promoLive(p, order.date))
      const card = wallets.find((w) => w.id === use.discountId && w.kind === 'percent' && walletLive(w, order.date))
      const amount = promo ? promoAmount(promo, base) : card ? percentOff(card, order) : 0
      if (order.discount || order.redemptions?.length || picks.length || amount <= 0 || amount > base - paidAmount(order)) return { error: 'ใช้ส่วนลดนี้ไม่ได้' }
      discount = promo ? { promotionId: promo.id, name: promo.name, amount } : isVoucher(card!) ? { voucherId: card.id, name: `${card.name} (${card.code})`, amount } : { packageId: card!.id, name: card!.name, amount }
    }
    return { used, discount }
  }

  // หักยอดในจังหวะเดียวกับบันทึกการชำระ (ส่วนลด % หัก 1 สิทธิ์)
  const consume = (used: Redemption[], discount: Order['discount']) => {
    const after = <T extends { id: string; left: number }>(w: T) => {
      const cut = used.filter((r) => (r.packageId ?? r.voucherId) === w.id).reduce((s, r) => s + r.cut, (discount?.packageId ?? discount?.voucherId) === w.id ? 1 : 0)
      return cut ? { ...w, left: w.left - cut } : w
    }
    setCustomerPackages((all) => all.map(after))
    setVouchers((all) => all.map(after))
  }

  const loadUsers = async () => setUsers(await api<User[]>('GET', '/users'))
  const signedIn = async (me: User) => {
    await loadUsers()
    setCurrentUserId(me.id)
  }
  useEffect(() => {
    api<User>('GET', '/me').then(signedIn).catch(() => setCurrentUserId(''))
    // ถามครั้งเดียวตอนเปิดแอป
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** เรียก API แก้ผู้ใช้แล้วโหลดรายชื่อใหม่ — คืนข้อความเหตุผลถ้าไม่สำเร็จ */
  const changeUsers = async (call: () => Promise<unknown>) => {
    try {
      await call()
      await loadUsers()
      return null
    } catch (e) {
      // session หมดอายุ/ถูกตัด → กลับหน้าล็อกอิน
      if (e instanceof ApiError && e.status === 401) setCurrentUserId('')
      else await loadUsers().catch(() => {})
      return errorText(e)
    }
  }

  const store: Store = {
    orders,
    staff,
    customers,
    // กันเบอร์ซ้ำ (architecture 5.7: UNIQUE(store_id, phone))
    addCustomer: (c) => {
      const dup = c.phone && customers.find((x) => samePhone(x.phone, c.phone))
      if (dup) return { error: `เบอร์นี้เป็นของ ${dup.nickname} อยู่แล้ว` }
      const id = `c${Date.now()}`
      setCustomers((all) => [...all, { ...c, id, memberCode: mock.memberCodeFor(all.length + 1), createdAt: todayISO() }])
      return { id }
    },
    updateCustomer: (id, patch) => {
      const dup = patch.phone && customers.find((x) => x.id !== id && samePhone(x.phone, patch.phone))
      if (dup) return `เบอร์นี้เป็นของ ${dup.nickname} อยู่แล้ว`
      setCustomers((all) => all.map((c) => (c.id === id ? { ...c, ...patch } : c)))
      return null
    },
    addCustomerNote: (id, text) =>
      setCustomers((all) => all.map((c) => (c.id === id ? { ...c, notes: [...c.notes, { text, at: todayISO() }] } : c))),
    shift,
    shifts,
    lastClose: shifts.at(-1)?.closeCounted ?? 0,
    cashCategories,
    addCash: (kind, c) => {
      const entry: CashEntry = { id: `e${Date.now()}`, kind, category: c.category, amount: kind === 'in' ? c.amount : -c.amount, note: c.note, at: nowMinutes() }
      setShift((s) => (s ? { ...s, entries: [...s.entries, entry] } : s))
      setCashCategories((all) => (all[kind].includes(c.category) ? all : { ...all, [kind]: [...all[kind], c.category] }))
    },
    closeShift: (counted, note) => {
      if (!shift) return
      const closed: Shift = { ...shift, closedAt: nowMinutes(), closeExpected: drawerCash(shift), closeCounted: counted, closeNote: note }
      setShifts((all) => [...all, closed])
      setShift(null)
    },
    wageClears,
    clearWages: (c) => setWageClears((all) => [...all, { ...c, id: `w${Date.now()}`, date: todayISO(), at: nowMinutes() }]),
    settings,
    saveSettings,
    receipt,
    saveReceipt,
    shop,
    saveShop,
    serviceGroups,
    services,
    saveService: (sv) => {
      const old = services.find((x) => x.id === sv.id)
      // ระยะเวลาที่ออเดอร์เคยใช้ ลบไม่ได้ ไม่งั้นค่ามือ/ราคาย้อนหลังเพี้ยน
      const lost = old?.variants.find((v) => !sv.variants.some((n) => n.duration === v.duration) && orders.some((o) => o.guests.some((g) => g.items.some((i) => i.serviceId === sv.id && i.duration === v.duration))))
      if (lost) return `ลบช่วง ${lost.duration} นาทีไม่ได้ เพราะมีออเดอร์ใช้อยู่ — ปิดใช้งานบริการแทนได้`
      setServices((all) => (old ? all.map((x) => (x.id === sv.id ? sv : x)) : [...all, sv]))
      return null
    },
    deleteService: (id) => {
      if (orders.some((o) => o.guests.some((g) => g.items.some((i) => i.serviceId === id)))) return 'มีออเดอร์ใช้บริการนี้แล้ว ลบไม่ได้ — ปิดใช้งานแทน'
      setServices((all) => all.filter((x) => x.id !== id))
      return null
    },
    moveService: (id, dir) =>
      setServices((all) => {
        const g = all.find((x) => x.id === id)?.groupId
        const ids = all.filter((x) => x.groupId === g).map((x) => x.id)
        const j = ids.indexOf(id) + dir
        if (j < 0 || j >= ids.length) return all
        const swap = ids[j]
        return all.map((x) => (x.id === id ? all.find((y) => y.id === swap)! : x.id === swap ? all.find((y) => y.id === id)! : x))
      }),
    saveGroup: (g) => {
      if (!g.name.trim()) return 'ใส่ชื่อกลุ่ม'
      if (serviceGroups.some((x) => x.id !== g.id && x.name.trim().toLowerCase() === g.name.trim().toLowerCase())) return 'มีกลุ่มชื่อนี้แล้ว'
      setGroups((all) => (all.some((x) => x.id === g.id) ? all.map((x) => (x.id === g.id ? g : x)) : [...all, g]))
      return null
    },
    deleteGroup: (id) => {
      if (services.some((x) => x.groupId === id)) return 'กลุ่มนี้ยังมีบริการอยู่ ย้ายหรือลบบริการก่อน'
      setGroups((all) => all.filter((x) => x.id !== id))
      setAddons((all) => all.map((a) => ({ ...a, groupIds: a.groupIds.filter((g) => g !== id) })))
      return null
    },
    packagePlans,
    savePackagePlan: (p) => setPlans((all) => upsert(all, p)),
    deletePackagePlan: (id) => {
      if (customerPackages.some((p) => p.planId === id)) return 'มีลูกค้าซื้อแพ็กเกจนี้แล้ว ลบไม่ได้ — ปิดใช้งานแทน'
      setPlans((all) => all.filter((x) => x.id !== id))
      return null
    },
    customerPackages,
    sellPackage: (planId, customerId, payments, info) => {
      const plan = packagePlans.find((p) => p.id === planId && p.active)
      const customer = customers.find((c) => c.id === customerId)
      if (!plan || !customer) return { error: 'ไม่พบแพ็กเกจหรือลูกค้า' }
      payments = payments.filter((x) => x.amount > 0)
      if (payments.reduce((s, x) => s + x.amount, 0) !== plan.price) return { error: 'ยอดชำระไม่ตรงกับราคาแพ็กเกจ' }
      const today = todayISO()
      const packageId = `cp${Date.now()}`
      setCustomerPackages((all) => [
        ...all,
        {
          id: packageId, customerId, planId, name: plan.name, kind: plan.kind,
          serviceIds: plan.services.mode === 'some' ? plan.services.ids : undefined,
          total: plan.value, left: plan.kind === 'percent' ? (plan.uses ?? 1) : plan.value,
          boughtAt: today, expiresAt: addDays(today, plan.validityDays),
        },
      ])
      return { orderId: createSale({ ...info, packageSale: { packageId, customerId, customerName: customer.nickname, name: plan.name, price: plan.price } }, payments, 'แพ็กเกจ') }
    },
    voucherCampaigns,
    saveVoucherCampaign: (c) => {
      setCampaigns((all) => upsert(all, c))
      if (c.purpose !== 'giveaway') return
      const issued = vouchers.filter((v) => v.campaignId === c.id).length
      const more = issueVouchers(c, Math.max(0, c.quota - issued), new Set(vouchers.map((v) => v.code)), c.from, c.to)
      // เลื่อนช่วงวันของแคมเปญ = โค้ดที่แจกไปแล้วเลื่อนตาม
      setVouchers((all) => [...all.map((v) => (v.campaignId === c.id ? { ...v, startsAt: c.from, expiresAt: c.to } : v)), ...more])
    },
    deleteVoucherCampaign: (id) => {
      const mine = vouchers.filter((v) => v.campaignId === id)
      const sold = voucherCampaigns.find((c) => c.id === id)?.purpose === 'sale' && mine.length > 0
      if (sold || mine.some((v) => v.left < (v.kind === 'percent' ? 1 : v.total))) return 'มีโค้ดที่ขายหรือใช้ไปแล้ว ลบไม่ได้ — ปิดใช้งานแทน'
      setCampaigns((all) => all.filter((x) => x.id !== id))
      setVouchers((all) => all.filter((v) => v.campaignId !== id))
      return null
    },
    vouchers,
    sellVoucher: (campaignId, payments, info) => {
      const c = voucherCampaigns.find((x) => x.id === campaignId && x.active && x.purpose === 'sale')
      if (!c) return { error: 'วอเชอร์นี้ไม่เปิดขาย' }
      payments = payments.filter((x) => x.amount > 0)
      if (payments.reduce((s, x) => s + x.amount, 0) !== c.price) return { error: 'ยอดชำระไม่ตรงกับราคาวอเชอร์' }
      const today = todayISO()
      const issued = issueVouchers(c, c.codesPerSale, new Set(vouchers.map((v) => v.code)), today, addDays(today, c.validityDays))
      const codes = issued.map((v) => v.code)
      setVouchers((all) => [...all, ...issued])
      return { orderId: createSale({ ...info, voucherSale: { campaignId, name: c.name, price: c.price, codes } }, payments, 'วอเชอร์') }
    },
    promotions,
    savePromotion: (p) => setPromotions((all) => (all.some((x) => x.id === p.id) ? all.map((x) => (x.id === p.id ? p : x)) : [...all, p])),
    // ออเดอร์เก่าเก็บชื่อ/ยอดส่วนลดไว้เอง ลบโปรไม่กระทบ
    deletePromotion: (id) => setPromotions((all) => all.filter((x) => x.id !== id)),
    addons,
    saveAddon: (a) => setAddons((all) => (all.some((x) => x.id === a.id) ? all.map((x) => (x.id === a.id ? a : x)) : [...all, a])),
    deleteAddon: (id) => setAddons((all) => all.filter((x) => x.id !== id)),
    productGroups,
    products,
    saveProduct: (p) => setProducts((all) => (all.some((x) => x.id === p.id) ? all.map((x) => (x.id === p.id ? p : x)) : [...all, p])),
    deleteProduct: (id) => {
      if (orders.some((o) => o.products?.some((l) => l.productId === id))) return 'มีการขายสินค้านี้แล้ว ลบไม่ได้ — ปิดใช้งานแทน'
      setProducts((all) => all.filter((x) => x.id !== id))
      return null
    },
    sellProducts: (lines, payments, use = {}, info) => {
      const picked = lines.filter((l) => l.qty > 0)
      if (!picked.length) return { error: 'ยังไม่ได้เลือกสินค้า' }
      const found = picked.map((l) => ({ l, p: products.find((x) => x.id === l.productId) }))
      for (const { l, p } of found) {
        if (!p) return { error: 'ไม่พบสินค้า' }
        if (!Number.isInteger(l.qty) || l.qty > p.stock) return { error: `${p.name} เหลือ ${p.stock} ชิ้น` }
      }
      const sold = found.map(({ l, p }) => ({ id: `pl${Date.now()}${p!.id}`, productId: p!.id, name: p!.name, qty: l.qty, price: p!.price }))
      const draft: Order = { id: '', orderNo: '', date: todayISO(), channelId: 'walkin', status: 'completed', guests: [], products: sold, payments: [], tip: 0 }
      const applied = applyUse(draft, use)
      if ('error' in applied) return { error: applied.error! }
      const { used, discount } = applied
      payments = payments.filter((x) => x.amount > 0)
      if (payments.reduce((s, x) => s + x.amount, 0) !== orderTotal({ ...draft, discount }) - used.reduce((s, r) => s + r.amount, 0)) return { error: 'ยอดชำระไม่ตรงกับยอดขาย' }
      const orderId = createSale({ ...info, discount, redemptions: used.length ? used : undefined, products: sold }, payments, 'สินค้า')
      consume(used, discount)
      setProducts((all) => all.map((p) => { const f = found.find((x) => x.p?.id === p.id); return f ? { ...p, stock: p.stock - f.l.qty } : p }))
      return { orderId }
    },
    saveProductGroup: (g) => {
      if (!g.name.trim()) return 'ใส่ชื่อกลุ่ม'
      if (productGroups.some((x) => x.id !== g.id && x.name.trim().toLowerCase() === g.name.trim().toLowerCase())) return 'มีกลุ่มชื่อนี้แล้ว'
      setProductGroups((all) => (all.some((x) => x.id === g.id) ? all.map((x) => (x.id === g.id ? g : x)) : [...all, g]))
      return null
    },
    deleteProductGroup: (id) => {
      if (products.some((x) => x.groupId === id)) return 'กลุ่มนี้ยังมีสินค้าอยู่ ย้ายหรือลบสินค้าก่อน'
      setProductGroups((all) => all.filter((x) => x.id !== id))
      return null
    },
    moveGroup: (id, dir) =>
      setGroups((all) => {
        const i = all.findIndex((x) => x.id === id)
        const j = i + dir
        if (j < 0 || j >= all.length) return all
        const next = [...all]
        ;[next[i], next[j]] = [next[j], next[i]]
        return next
      }),
    shiftPrompt,
    addOrder: (o) => {
      for (const i of o.guests.flatMap((g) => g.items)) {
        const err = (i.staffId && staffBlock(i.staffId, i.serviceId)) || (i.bedId && bedBlock(i.bedId, i.serviceId))
        if (err) return { error: err }
      }
      const id = `o${Date.now()}`
      setOrders((all) => {
        const n = all.filter((x) => x.date === o.date).length + 1
        return [...all, { ...o, id, orderNo: mock.orderNoFor(o.date, n) }]
      })
      return { id }
    },
    updateOrder: (id, patch) => setOrders((all) => all.map((o) => (o.id === id ? { ...o, ...patch } : o))),
    pay: (id, payments, tip, use = {}, note) => {
      const order = orders.find((o) => o.id === id)
      const blocked = payBlock(order)
      if (!order || blocked) return blocked
      const applied = applyUse(order, use)
      if ('error' in applied) return applied.error!
      const { used, discount } = applied
      payments = payments.filter((p) => p.amount > 0)
      // ตั้งค่า "เวลาชำระ": booking = ไม่เกินเวลาเริ่มบริการแรกของออเดอร์
      const firstStart = Math.min(...order.guests.flatMap((g) => g.items.map((i) => i.start)))
      const at = settings.paymentTime === 'booking' ? Math.min(nowMinutes(), firstStart) : nowMinutes()
      consume(used, discount)
      setOrders((all) =>
        all.map((o) =>
          o.id === id
            ? { ...o, tip: o.tip + tip, soldAt: payments.length ? o.soldAt : at, payNote: [o.payNote, note?.trim()].filter(Boolean).join(' · ') || undefined, discount: discount ?? o.discount, redemptions: used.length ? [...(o.redemptions ?? []), ...used] : o.redemptions, payments: [...o.payments, ...payments.map((p, i) => ({ ...p, id: `p${Date.now()}${i}`, at }))] }
            : o,
        ),
      )
      // เงินสดเข้าลิ้นชัก, ทิปจ่ายหมอออกจากลิ้นชักทันที (architecture 5.12)
      const cashIn = payments.filter((p) => p.method === 'cash').reduce((s, p) => s + p.amount, 0)
      const orderNo = order.orderNo
      const auto: CashEntry[] = []
      if (cashIn > 0) auto.push({ id: `e${Date.now()}a`, kind: 'order', category: 'บริการ', amount: cashIn, note: `#${orderNo}`, at })
      if (tip > 0) auto.push({ id: `e${Date.now()}b`, kind: 'tip', category: 'ทิปหมอ', amount: -tip, note: `ทิป #${orderNo}`, at })
      setShift((s) => (s ? { ...s, entries: [...s.entries, ...auto] } : s))
      return null
    },
    setStaff,
    openShift: (counted, note) => {
      const date = todayISO()
      const n = shifts.filter((s) => s.date === date).length + 1
      setShift({ no: `${date.replaceAll('-', '')}-${n}`, date, openedAt: nowMinutes(), counted, openNote: note, entries: [] })
      shiftPrompt?.()
      setShiftPrompt(null)
    },
    withShift: (fn) => (shift ? fn() : setShiftPrompt(() => fn)),
    cancelShiftPrompt: () => setShiftPrompt(null),
    staffOnDate: (date) => {
      if (date === todayISO()) return staff.filter((s) => s.working).sort((a, b) => a.queuePos! - b.queuePos!)
      const booked = new Set(orders.filter((o) => o.date === date && o.status !== 'cancelled').flatMap((o) => o.guests.flatMap((g) => g.items.map((i) => i.staffId))))
      return staff.filter((s) => worksOn(s, date) || booked.has(s.id))
    },
    staffFor: (date, serviceId, keepId) => store.staffOnDate(date).filter((s) => s.id === keepId || (s.active && canDo(s, serviceId))),
    users,
    currentUserId,
    login: async (identifier, password, remember) => {
      try {
        await signedIn(await api<User>('POST', '/auth/login', { identifier, password, remember }))
        return null
      } catch (e) {
        return errorText(e)
      }
    },
    // ออกไม่สำเร็จ = cookie ยังอยู่ จึงต้องบอก ไม่ใช่ทำเป็นว่าออกแล้ว
    logout: () => {
      api('POST', '/auth/logout').then(
        () => {
          setCurrentUserId('')
          setUsers([])
        },
        (e) => toast.error(`ออกจากระบบไม่สำเร็จ: ${errorText(e)}`),
      )
    },
    // ตรวจในหน้าจอก่อนเพื่อแจ้งเร็ว — server ตรวจซ้ำ
    saveUser: async (u, secrets = {}) => {
      const old = users.find((x) => x.id === u.id)
      const err = Object.values(userErrors(u, users))[0] ?? (old ? userGuard(old, u, users, currentUserId ?? '') : null)
      if (err) return err
      return changeUsers(async () => {
        if (!old) return api('POST', '/users', { ...u, ...secrets, id: undefined })
        // ไม่แก้ข้อมูล = ไม่ต้อง PUT (คนที่ไม่ใช่เจ้าของจะได้เปลี่ยนรหัสตัวเองได้)
        if (JSON.stringify(u) !== JSON.stringify(old)) await api('PUT', `/users/${u.id}`, u)
        if (secrets.password) await api('PUT', `/users/${u.id}/password`, { password: secrets.password })
        if (secrets.pin) await api('PUT', `/users/${u.id}/pin`, { pin: secrets.pin })
      })
    },
    deleteUser: async (id) => {
      const old = users.find((x) => x.id === id)
      if (!old) return null
      return userGuard(old, null, users, currentUserId ?? '') ?? changeUsers(() => api('DELETE', `/users/${id}`))
    },
    channels,
    saveChannel: (c) => {
      const old = channels.find((x) => x.id === c.id)
      const name = c.name.trim()
      if (old?.kind === 'walkin') return 'Walk-in เป็นช่องทางประจำร้าน แก้ไขไม่ได้'
      if (!name) return 'กรอกชื่อช่องทางการจอง'
      if (c.kind === 'walkin') return 'สร้างช่องทาง Walk-in เพิ่มไม่ได้'
      if (channels.some((x) => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase())) return 'มีช่องทางชื่อนี้แล้ว'
      if (old && old.kind !== c.kind) return 'เปลี่ยนประเภทช่องทางไม่ได้'
      let commission: number | undefined
      let payDay: number | undefined
      if (c.kind === 'agency') {
        commission = c.commission
        if (commission != null && (!Number.isFinite(commission) || commission < 0 || commission > 100)) return 'ค่าคอมมิชชันต้องอยู่ระหว่าง 0–100%'
        payDay = c.payDay
        if (payDay != null && (!Number.isInteger(payDay) || payDay < 1 || payDay > 31)) return 'วันที่จ่ายต้องเป็นวันที่ 1–31'
      }
      const next: Channel = { id: c.id, name, kind: c.kind, active: c.active, commission, payDay }
      setChannels((all) => (old ? all.map((x) => (x.id === c.id ? next : x)) : [...all, next]))
      return null
    },
    deleteChannel: (id) => {
      const c = channels.find((x) => x.id === id)
      if (!c) return null
      if (c.kind === 'walkin') return 'Walk-in เป็นช่องทางประจำร้าน ลบไม่ได้'
      if (orders.some((o) => o.channelId === id)) return `“${c.name}” มีออเดอร์ใช้อยู่แล้ว ลบไม่ได้ — ปิดใช้งานแทน`
      setChannels((all) => all.filter((x) => x.id !== id))
      return null
    },
    payChannels,
    savePayChannel: (p) => {
      const old = payChannels.find((x) => x.id === p.id)
      const name = p.name.trim()
      const label = p.method === 'card' ? 'ชื่อบัตรเครดิต' : p.method === 'ewallet' ? 'ชื่อวอลเล็ต' : 'ชื่อบัญชี'
      if (old && old.method !== p.method) return 'เปลี่ยนประเภทช่องทางไม่ได้'
      let next: PayChannel = { id: p.id, method: p.method, name, active: p.active, logo: p.logo }
      if (p.method === 'transfer') {
        const no = (p.accountNo ?? '').replace(/[\s-]/g, '')
        if (!p.bank?.trim()) return 'เลือกธนาคาร'
        if (!no) return 'กรอกเลขที่บัญชี'
        if (!/^\d{10,15}$/.test(no)) return 'เลขที่บัญชีต้องเป็นตัวเลข 10–15 หลัก'
        next = { ...next, name: name || p.bank, bank: p.bank.trim(), accountName: p.accountName?.trim() || undefined, accountNo: p.accountNo!.trim(), promptPay: p.promptPay?.trim() || undefined }
      } else if (!name) return `กรอก${label}`
      if (payChannels.some((x) => x.id !== p.id && x.method === p.method && (p.method === 'transfer' ? x.accountNo?.replace(/[\s-]/g, '') === (next.accountNo ?? '').replace(/[\s-]/g, '') : x.name.toLowerCase() === next.name.toLowerCase()))) return p.method === 'transfer' ? 'มีบัญชีเลขที่นี้แล้ว' : 'มีช่องทางชื่อนี้แล้ว'
      setPayChannels((all) => (old ? all.map((x) => (x.id === p.id ? next : x)) : [...all, next]))
      return null
    },
    deletePayChannel: (id) => {
      const p = payChannels.find((x) => x.id === id)
      if (!p) return null
      if (orders.some((o) => o.payments.some((y) => y.channelId === id))) return `“${p.name}” มีรายการชำระเงินใช้อยู่แล้ว ลบไม่ได้ — ปิดใช้งานแทน`
      setPayChannels((all) => all.filter((x) => x.id !== id))
      return null
    },
    nationalities,
    occupations,
    saveCustomerOption: (kind, o) => {
      const list = kind === 'nationality' ? nationalities : occupations
      const old = list.find((x) => x.id === o.id)
      const name = o.name.trim()
      if (!name) return kind === 'nationality' ? 'กรอกสัญชาติ' : 'กรอกอาชีพ'
      if (list.some((x) => x.id !== o.id && x.name === name)) return 'มีชื่อนี้แล้ว'
      const set = kind === 'nationality' ? setNationalities : setOccupations
      set((all) => (old ? all.map((x) => (x.id === o.id ? { ...o, name } : x)) : [...all, { ...o, name }]))
      // ลูกค้าเก็บเป็นชื่อ — เปลี่ยนชื่อแล้วต้องตามไปแก้ ไม่งั้นตัวกรอง/รายงานแตกเป็นสองกลุ่ม
      if (old && old.name !== name) setCustomers((all) => all.map((c) => (c[kind] === old.name ? { ...c, [kind]: name } : c)))
      return null
    },
    deleteCustomerOption: (kind, id) => {
      const o = (kind === 'nationality' ? nationalities : occupations).find((x) => x.id === id)
      if (!o) return null
      const n = customers.filter((c) => c[kind] === o.name).length
      if (n) return `มีลูกค้า ${n} คนใช้ “${o.name}” อยู่ ลบไม่ได้ — ปิดใช้งานแทน`
      ;(kind === 'nationality' ? setNationalities : setOccupations)((all) => all.filter((x) => x.id !== id))
      return null
    },
    floors,
    rooms,
    beds,
    bedsOnDate: (date) => {
      const used = new Set(orders.filter((o) => o.date === date && o.status !== 'cancelled').flatMap((o) => o.guests.flatMap((g) => g.items.map((i) => i.bedId))))
      return beds.filter((b) => bedLive(b, rooms, floors) || used.has(b.id))
    },
    bedsFor: (serviceId, keepId) => {
      const kinds = services.find((s) => s.id === serviceId)?.bedKinds
      return beds.filter((b) => b.id === keepId || (bedLive(b, rooms, floors) && (!kinds || kinds.includes(b.kind))))
    },
    saveFloor: (f) => {
      const old = floors.find((x) => x.id === f.id)
      if (!f.name.trim()) return 'กรอกชื่อชั้น'
      if (floors.some((x) => x.id !== f.id && x.name === f.name.trim())) return 'มีชั้นชื่อนี้แล้ว'
      if (old?.active && !f.active) {
        const n = upcomingOnBeds(bedsOfFloor(f.id)).length
        if (n) return `ยังมีคิวล่วงหน้า ${n} รายการที่ใช้เตียงใน${f.name} ย้ายหรือยกเลิกก่อน`
      }
      setFloors((all) => (old ? all.map((x) => (x.id === f.id ? { ...f, name: f.name.trim() } : x)) : [...all, { ...f, name: f.name.trim() }]))
      return null
    },
    deleteFloor: (id) => {
      if (rooms.some((r) => r.floorId === id)) return 'ยังมีห้องในชั้นนี้ ลบหรือย้ายห้องก่อน'
      setFloors((all) => all.filter((x) => x.id !== id))
      return null
    },
    saveRoom: (r) => {
      const old = rooms.find((x) => x.id === r.id)
      if (!r.name.trim()) return 'กรอกชื่อห้อง'
      if (!r.code.trim()) return 'กรอกรหัสย่อห้อง'
      if (!floors.some((f) => f.id === r.floorId)) return 'เลือกชั้น'
      if (rooms.some((x) => x.id !== r.id && x.floorId === r.floorId && x.name === r.name.trim())) return 'ชั้นนี้มีห้องชื่อนี้แล้ว'
      if (rooms.some((x) => x.id !== r.id && x.code === r.code.trim())) return 'รหัสย่อห้องนี้ถูกใช้แล้ว'
      // ปิดห้อง หรือย้ายห้องไปชั้นที่ปิดอยู่ — เตียงที่ใช้ได้อยู่จะใช้ไม่ได้ ต้องไม่มีคิวล่วงหน้าค้าง
      const after = old ? rooms.map((x) => (x.id === r.id ? r : x)) : [...rooms, r]
      const lost = beds.filter((b) => b.roomId === r.id && bedLive(b, rooms, floors) && !bedLive(b, after, floors)).map((b) => b.id)
      const n = upcomingOnBeds(lost).length
      if (n) return `ยังมีคิวล่วงหน้า ${n} รายการที่ใช้เตียงใน${r.name} ย้ายหรือยกเลิกก่อน`
      const clean = { ...r, name: r.name.trim(), code: r.code.trim() }
      setRooms((all) => (old ? all.map((x) => (x.id === r.id ? clean : x)) : [...all, clean]))
      return null
    },
    deleteRoom: (id) => {
      if (beds.some((b) => b.roomId === id)) return 'ยังมีเตียงในห้องนี้ ลบหรือย้ายเตียงก่อน'
      setRooms((all) => all.filter((x) => x.id !== id))
      return null
    },
    saveBed: (b) => {
      const old = beds.find((x) => x.id === b.id)
      if (!b.name.trim()) return 'กรอกชื่อเตียง'
      if (!b.code.trim()) return 'กรอกรหัสย่อเตียง'
      if (!rooms.some((r) => r.id === b.roomId)) return 'เลือกห้อง'
      if (beds.some((x) => x.id !== b.id && x.name === b.name.trim())) return 'มีเตียงชื่อนี้แล้ว'
      if (beds.some((x) => x.id !== b.id && x.code === b.code.trim())) return 'รหัสย่อเตียงนี้ถูกใช้แล้ว'
      const upcoming = upcomingOnBeds([b.id])
      // ปิดเตียง หรือย้ายไปห้องที่ปิดอยู่ — ใช้ไม่ได้แล้ว ต้องไม่มีคิวล่วงหน้าค้าง
      if (old && bedLive(old, rooms, floors) && !bedLive(b, rooms, floors) && upcoming.length) return `${b.name} ยังมีคิวล่วงหน้า ${upcoming.length} รายการ ย้ายหรือยกเลิกก่อน`
      if (old && old.kind !== b.kind) {
        const bad = upcoming.find((i) => !services.find((s) => s.id === i.serviceId)?.bedKinds.includes(b.kind))
        if (bad) return `เปลี่ยนเป็น${kindName(b.kind)}ไม่ได้ เพราะยังมีคิวล่วงหน้าที่บริการนั้นใช้${kindName(b.kind)}ไม่ได้`
      }
      const clean = { ...b, name: b.name.trim(), code: b.code.trim() }
      setBeds((all) => (old ? all.map((x) => (x.id === b.id ? clean : x)) : [...all, clean]))
      return null
    },
    deleteBed: (id) => {
      const b = beds.find((x) => x.id === id)
      if (!b) return null
      if (orders.some((o) => o.guests.some((g) => g.items.some((i) => i.bedId === id)))) return `${b.name} เคยมีออเดอร์แล้ว ลบไม่ได้ — ปิดใช้งานแทน`
      setBeds((all) => all.filter((x) => x.id !== id))
      return null
    },
    staffTypes,
    commissionRules,
    saveCommission: (rules, base) => {
      setCommissionRules(rules)
      setServices((all) => all.map((s) => ({ ...s, variants: s.variants.map((v) => ({ ...v, commission: base[`${s.id}|${v.duration}`] ?? v.commission })) })))
    },
    saveStaff: (s) => {
      const old = staff.find((x) => x.id === s.id)
      if (!s.nickname.trim()) return 'กรอกชื่อเล่น'
      if (!staffTypes.some((t) => t.id === s.typeId)) return 'เลือกประเภทหมอนวด'
      if (!s.workDays.length) return 'เลือกวันทำงานอย่างน้อย 1 วัน'
      const today = todayISO()
      const upcoming = orders.filter((o) => o.date >= today && (o.status === 'booked' || o.status === 'in_service')).flatMap((o) => o.guests.flatMap((g) => g.items)).filter((i) => i.staffId === s.id)
      if (old?.active && !s.active) {
        if (old.working) return `${s.nickname} กำลังเข้างานอยู่ เลิกงานที่หน้าเข้างานก่อน`
        if (upcoming.length) return `${s.nickname} ยังมีคิวล่วงหน้า ${upcoming.length} รายการ ย้ายหรือยกเลิกก่อน`
      }
      if (s.serviceIds) {
        const lost = upcoming.find((i) => !s.serviceIds!.includes(i.serviceId))
        if (lost) return `${s.nickname} ยังมีคิวบริการที่ตัดออก (${services.find((x) => x.id === lost.serviceId)?.name ?? lost.serviceId}) ย้ายคิวก่อน`
      }
      setStaff((all) => (old ? all.map((x) => (x.id === s.id ? { ...s, working: old.working, queuePos: old.queuePos } : x)) : [...all, { ...s, working: false, queuePos: null }]))
      return null
    },
    deleteStaff: (id) => {
      const s = staff.find((x) => x.id === id)
      if (!s) return null
      if (s.working) return `${s.nickname} กำลังเข้างานอยู่ เลิกงานก่อน`
      if (orders.some((o) => o.guests.some((g) => g.items.some((i) => i.staffId === id))) || wageClears.some((c) => c.staffId === id))
        return `${s.nickname} มีประวัติงานหรือค่ามือแล้ว ลบไม่ได้ — ย้ายไปพักงานแทน`
      setStaff((all) => all.filter((x) => x.id !== id))
      return null
    },
    saveStaffType: (t) => {
      if (!t.name.trim()) return 'กรอกชื่อประเภทหมอนวด'
      if (staffTypes.some((x) => x.id !== t.id && x.name === t.name.trim())) return 'มีประเภทชื่อนี้แล้ว'
      setStaffTypes((all) => (all.some((x) => x.id === t.id) ? all.map((x) => (x.id === t.id ? t : x)) : [...all, t]))
      return null
    },
    deleteStaffType: (id) => {
      if (staff.some((s) => s.typeId === id)) return 'ยังมีหมอในประเภทนี้ ย้ายหมอไปประเภทอื่นก่อน'
      setStaffTypes((all) => all.filter((x) => x.id !== id))
      return null
    },
    isFree: (kind, id, date, start, end, ignoreItemId) => !overlaps(busySpans(orders, kind, id, date, ignoreItemId), start, end),
    setItemAddons: (orderId, itemId, next) => {
      const order = orders.find((o) => o.id === orderId)
      if (!order?.guests.some((g) => g.items.some((i) => i.id === itemId))) return 'ไม่พบรายการนี้'
      if (!canEditAddons(order)) return 'ออเดอร์นี้แก้บริการเสริมไม่ได้แล้ว'
      setOrders((all) => all.map((o) => (o.id !== orderId ? o : { ...o, guests: o.guests.map((g) => ({ ...g, items: g.items.map((i) => (i.id === itemId ? { ...i, addons: next.length ? next : undefined } : i)) })) })))
      return null
    },
    moveItem: (orderId, itemId, patch) => {
      const order = orders.find((o) => o.id === orderId)
      const item = order?.guests.flatMap((g) => g.items).find((i) => i.id === itemId)
      if (!order || !item) return 'ไม่พบรายการนี้'
      const today = todayISO()
      if (order.date < today) return 'คิวของวันที่ผ่านมาแล้วย้ายไม่ได้'
      const next = { ...item, ...patch }
      const end = next.start + next.duration
      const range = `${hhmm(next.start)} - ${hhmm(end)}`
      if (next.start < DAY_START || end > DAY_END) return `ช่วง ${range} อยู่นอกเวลาเปิดร้าน`
      if (next.staffId) {
        const s = staff.find((x) => x.id === next.staffId)!
        // ไม่เปลี่ยนหมอ (แค่ย้ายเวลา) ไม่ตรวจซ้ำ — คิวเดิมของหมอที่ถูกตัดสิทธิ์ทีหลังยังย้ายเวลาได้
        const err = next.staffId !== item.staffId && staffBlock(s.id, next.serviceId)
        if (err) return err
        if (order.date === today && !s.working) return `${s.nickname} ยังไม่เข้างาน`
        if (!store.isFree('staffId', s.id, order.date, next.start, end, item.id)) return `${s.nickname} มีคิวอื่นช่วง ${range}`
      }
      if (next.bedId) {
        const bed = beds.find((b) => b.id === next.bedId)!
        // ไม่เปลี่ยนเตียง (แค่ย้ายเวลา) ไม่ตรวจว่าปิดใช้งานซ้ำ — คิวเดิมบนเตียงที่ถูกปิดทีหลังยังย้ายเวลาได้
        const err = next.bedId !== item.bedId ? bedBlock(bed.id, next.serviceId) : ''
        if (err) return err
        if (!services.find((x) => x.id === next.serviceId)!.bedKinds.includes(bed.kind)) return `${services.find((x) => x.id === next.serviceId)!.name} ใช้${kindName(bed.kind)} ${bed.name} ไม่ได้`
        if (!store.isFree('bedId', bed.id, order.date, next.start, end, item.id)) return `${kindName(bed.kind)} ${bed.name} ไม่ว่างช่วง ${range}`
      }
      // เปลี่ยนหมอแล้ว "ลูกค้าขอ" ไม่ใช่หมอคนเดิมอีกต่อไป
      if (patch.staffId !== undefined && patch.staffId !== item.staffId && patch.isRequest === undefined) next.isRequest = false
      setOrders((all) =>
        all.map((o) => (o.id !== orderId ? o : { ...o, guests: o.guests.map((g) => ({ ...g, items: g.items.map((i) => (i.id === itemId ? next : i)) })) })),
      )
      return null
    },
  }

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore ต้องอยู่ใน StoreProvider')
  return s
}
