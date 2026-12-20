// ข้อมูลหลัก ลูกค้า และผู้ใช้มาจาก API · ออเดอร์ เข้างาน และแคชเชียร์ยังอยู่ในหน่วยความจำ (รีเฟรชแล้วหาย) — shortcut: ย้ายขึ้น API ในเฟส 1 ช่วง B และ C
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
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
  addCustomer: (c: NewCustomer) => Promise<{ id: string } | { error: string }>
  updateCustomer: (id: string, patch: Partial<NewCustomer>) => Promise<string | null>
  addCustomerNote: (id: string, text: string) => Promise<string | null>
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
  saveSettings: (s: AppSettings) => Promise<string | null>
  receipt: ReceiptSettings
  saveReceipt: (s: ReceiptSettings) => Promise<string | null>
  shop: Shop
  saveShop: (s: Shop) => Promise<string | null>
  /** เรียงตามลำดับแสดงผล — กลุ่มเรียงใน serviceGroups, บริการเรียงในกลุ่มตามลำดับใน services */
  serviceGroups: ServiceGroup[]
  services: Service[]
  /** เพิ่ม/แก้บริการ (id เดิม = แก้) — คืนข้อความเหตุผลถ้าบันทึกไม่ได้ */
  saveService: (s: Service) => Promise<string | null>
  deleteService: (id: string) => Promise<string | null>
  /** เลื่อนขึ้น/ลงภายในกลุ่มเดียวกัน */
  moveService: (id: string, dir: -1 | 1) => Promise<string | null>
  saveGroup: (g: ServiceGroup) => Promise<string | null>
  deleteGroup: (id: string) => Promise<string | null>
  moveGroup: (id: string, dir: -1 | 1) => Promise<string | null>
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
  saveAddon: (a: Addon) => Promise<string | null>
  deleteAddon: (id: string) => Promise<string | null>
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
  saveChannel: (c: Channel) => Promise<string | null>
  deleteChannel: (id: string) => Promise<string | null>
  /** ช่องทางย่อยของการรับเงิน: ยี่ห้อบัตร / บัญชีโอน / อีวอลเล็ต (รวมที่ปิดใช้งาน) */
  payChannels: PayChannel[]
  savePayChannel: (p: PayChannel) => Promise<string | null>
  deletePayChannel: (id: string) => Promise<string | null>
  /** สัญชาติ/อาชีพที่ร้านตั้งไว้ (รวมที่ปิดใช้งาน) */
  nationalities: CustomerOption[]
  occupations: CustomerOption[]
  /** เพิ่ม/แก้ (id เดิม = แก้ — เปลี่ยนชื่อแล้วลูกค้าที่ใช้ชื่อเดิมเปลี่ยนตาม) · ลบได้เฉพาะที่ไม่มีลูกค้าใช้ */
  saveCustomerOption: (kind: OptionKind, o: CustomerOption) => Promise<string | null>
  deleteCustomerOption: (kind: OptionKind, id: string) => Promise<string | null>
  floors: Floor[]
  rooms: Room[]
  beds: Bed[]
  /** แถวเตียงบนตารางคิววันนั้น: เตียงที่ใช้งานได้ + เตียงที่ปิดไปแล้วแต่วันนั้นยังมีคิว (คิวไม่หาย) */
  bedsOnDate: (date: string) => Bed[]
  /** เตียง/เก้าอี้ที่เลือกให้บริการนี้ได้: ใช้งานได้ + ชนิดตรงกับบริการ (keepId = ที่เลือกอยู่ ไม่ตัดทิ้ง) */
  bedsFor: (serviceId: string, keepId?: string | null) => Bed[]
  /** บันทึกชั้น/ห้อง/เตียง (id เดิม = แก้) และลบ — คืนข้อความเหตุผลถ้าทำไม่ได้ */
  saveFloor: (f: Floor) => Promise<string | null>
  deleteFloor: (id: string) => Promise<string | null>
  saveRoom: (r: Room) => Promise<string | null>
  deleteRoom: (id: string) => Promise<string | null>
  saveBed: (b: Bed) => Promise<string | null>
  deleteBed: (id: string) => Promise<string | null>
  staffTypes: StaffType[]
  commissionRules: CommissionRules
  /** บันทึกหน้า "ค่ามือหมอนวด": กติกา + ค่ามือตั้งต้นของแต่ละช่วงเวลา (คีย์ `บริการ|นาที`) */
  saveCommission: (rules: CommissionRules, base: Record<string, number>) => Promise<string | null>
  /** เพิ่ม/แก้หมอ (id เดิม = แก้) — คืนข้อความเหตุผลถ้าบันทึกไม่ได้ */
  saveStaff: (s: Staff) => Promise<string | null>
  /** ลบได้เฉพาะหมอที่ไม่มีประวัติงานเลย ไม่งั้นให้ย้ายไปพักงาน */
  deleteStaff: (id: string) => Promise<string | null>
  saveStaffType: (t: StaffType) => Promise<string | null>
  deleteStaffType: (id: string) => Promise<string | null>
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
  const [orders, setOrders] = useState<Order[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [staffTypes, setStaffTypes] = useState<StaffType[]>([])
  const [floors, setFloors] = useState<Floor[]>([])
  const [nationalities, setNationalities] = useState<CustomerOption[]>([])
  const [channels, setChannels] = useState<Channel[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [payChannels, setPayChannels] = useState<PayChannel[]>([])
  const [occupations, setOccupations] = useState<CustomerOption[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [beds, setBeds] = useState<Bed[]>([])
  const [commissionRules, setCommissionRules] = useState<CommissionRules>({ mode: 'all', rates: {} })
  const [customers, setCustomers] = useState<Customer[]>([])
  const [shift, setShift] = useState<Shift | null>(null)
  const [shifts, setShifts] = useState<Shift[]>([])
  const [cashCategories, setCashCategories] = useState({ in: ['นำเงินเข้า'], out: ['นำเงินออก', 'ซื้อของเข้าร้าน', 'ค่าไฟ'] })
  const [wageClears, setWageClears] = useState<WageClear[]>([])
  const [settings, setSettings] = useState(mock.defaultSettings)
  const [shop, setShop] = useState(mock.defaultShop)
  const [receipt, setReceipt] = useState(mock.defaultReceipt)
  const [services, setServices] = useState<Service[]>([])
  const [serviceGroups, setGroups] = useState<ServiceGroup[]>([])
  const [addons, setAddons] = useState<Addon[]>([])
  const [promotions, setPromotions] = useState<Promotion[]>([])
  const [packagePlans, setPlans] = useState<PackagePlan[]>([])
  const [voucherCampaigns, setCampaigns] = useState<VoucherCampaign[]>([])
  const [customerPackages, setCustomerPackages] = useState<CustomerPackage[]>([])
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [productGroups, setProductGroups] = useState<ProductGroup[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [shiftPrompt, setShiftPrompt] = useState<(() => void) | null>(null)

  const walkinId = channels.find((c) => c.kind === 'walkin')?.id ?? ''

  // ออเดอร์ขาย (ไม่มีคิว) ที่รับเงินแล้ว + เงินสดเข้าลิ้นชัก
  const createSale = (extra: Partial<Order>, payments: NewPayment[], category: string) => {
    const date = todayISO()
    const at = nowMinutes()
    const id = Date.now()
    const orderNo = mock.orderNoFor(date, orders.filter((o) => o.date === date).length + 1)
    setOrders((all) => [
      ...all,
      { id: `o${id}`, orderNo, date, channelId: walkinId, status: 'completed', guests: [], tip: 0, soldAt: at, payments: payments.map((x, i) => ({ ...x, id: `p${id}${i}`, at })), ...extra },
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

  // โหลดจาก server ทีละชุด — บันทึกแล้วโหลดชุดที่เกี่ยวใหม่ หน้าจอจึงตรงกับฐานข้อมูลเสมอ
  const into = <T,>(path: string, set: (v: T) => void) => () => api<T>('GET', path).then(set)
  const loaders = {
    users: into('/users', setUsers),
    floors: into('/floors', setFloors),
    rooms: into('/rooms', setRooms),
    beds: into('/beds', setBeds),
    serviceGroups: into('/service-groups', setGroups),
    services: into('/services', setServices),
    addons: into('/addons', setAddons),
    staffTypes: into('/staff-types', setStaffTypes),
    // working/queuePos ยังไม่อยู่บน server (หน้าเข้างาน เฟส 1 ช่วง B) จึงคงค่าในเครื่องไว้
    staff: into('/staff', (list: Staff[]) => setStaff((old) => list.map((s) => {
      const o = old.find((x) => x.id === s.id)
      return { ...s, working: o?.working ?? false, queuePos: o?.queuePos ?? null }
    }))),
    commission: into('/commission', setCommissionRules),
    channels: into('/channels', setChannels),
    payChannels: into('/pay-channels', setPayChannels),
    shop: into('/shop', setShop),
    settings: into('/settings', setSettings),
    receipt: into('/receipt', setReceipt),
    nationalities: into('/nationalities', setNationalities),
    occupations: into('/occupations', setOccupations),
    customers: into('/customers', setCustomers),
  }
  type Key = keyof typeof loaders
  const reload = (keys: Key[]) => Promise.all(keys.map((k) => loaders[k]()))

  const signedIn = async (me: User) => {
    await reload(Object.keys(loaders) as Key[])
    setCurrentUserId(me.id)
  }
  useEffect(() => {
    api<User>('GET', '/me').then(signedIn).catch((e) => {
      if (!(e instanceof ApiError && e.status === 401)) toast.error(errorText(e))
      setCurrentUserId('')
    })
    // ถามครั้งเดียวตอนเปิดแอป
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** เรียก API แก้ข้อมูลแล้วโหลดชุดที่เกี่ยวใหม่ — คืนข้อความเหตุผลถ้าไม่สำเร็จ */
  const change = async (keys: Key[], call: () => Promise<unknown>) => {
    try {
      await call()
      await reload(keys)
      return null
    } catch (e) {
      // session หมดอายุ/ถูกตัด → กลับหน้าล็อกอิน
      if (e instanceof ApiError && e.status === 401) setCurrentUserId('')
      else await reload(keys).catch(() => {})
      return errorText(e)
    }
  }
  // กดบันทึกรัว ๆ ต้องไม่สร้างข้อมูลซ้ำ: คำสั่งเดียวกันที่ยังไม่เสร็จใช้ผลร่วมกัน
  const inFlight = useRef(new Map<string, Promise<string | null>>())
  const send = (keys: Key[], method: string, path: string, body?: unknown) => {
    const same = `${method} ${path} ${JSON.stringify(body)}`
    let p = inFlight.current.get(same)
    if (!p) {
      p = change(keys, () => api(method, path, body)).finally(() => inFlight.current.delete(same))
      inFlight.current.set(same, p)
    }
    return p
  }
  /** id ที่มีอยู่แล้ว = แก้ · ไม่มี = สร้าง (id ชั่วคราวจากหน้าจอไม่ส่งไป) */
  const save = <T extends { id: string }>(keys: Key[], path: string, list: T[], v: T) =>
    list.some((x) => x.id === v.id) ? send(keys, 'PUT', `${path}/${v.id}`, v) : send(keys, 'POST', path, { ...v, id: undefined })
  /** เลื่อนลำดับ: ส่ง id ตามลำดับใหม่ทั้งชุด */
  const reorder = (keys: Key[], path: string, next: { id: string }[]) => send(keys, 'PUT', path, { ids: next.map((x) => x.id) })
  const optionPath = { nationality: '/nationalities', occupation: '/occupations' } as const
  const optionKey = { nationality: 'nationalities', occupation: 'occupations' } as const

  const store: Store = {
    orders,
    staff,
    customers,
    // server กันเบอร์ซ้ำอีกชั้น — ตรวจที่นี่เพื่อบอกได้ว่าเบอร์เป็นของใคร
    addCustomer: async (c) => {
      const dup = c.phone && customers.find((x) => samePhone(x.phone, c.phone))
      if (dup) return { error: `เบอร์นี้เป็นของ ${dup.nickname} อยู่แล้ว` }
      let id = ''
      const error = await change(['customers'], async () => ({ id } = await api<Customer>('POST', '/customers', c)))
      return error ? { error } : { id }
    },
    updateCustomer: async (id, patch) => {
      const dup = patch.phone && customers.find((x) => x.id !== id && samePhone(x.phone, patch.phone))
      if (dup) return `เบอร์นี้เป็นของ ${dup.nickname} อยู่แล้ว`
      return send(['customers'], 'PUT', `/customers/${id}`, { ...customers.find((x) => x.id === id), ...patch })
    },
    addCustomerNote: (id, text) => send(['customers'], 'POST', `/customers/${id}/notes`, { text }),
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
    saveSettings: (v) => send(['settings'], 'PUT', '/settings', v),
    receipt,
    saveReceipt: (v) => send(['receipt'], 'PUT', '/receipt', v),
    shop,
    saveShop: (v) => send(['shop'], 'PUT', '/shop', v),
    serviceGroups,
    services,
    saveService: async (sv) => {
      const old = services.find((x) => x.id === sv.id)
      // ระยะเวลาที่ออเดอร์เคยใช้ ลบไม่ได้ ไม่งั้นค่ามือ/ราคาย้อนหลังเพี้ยน
      const lost = old?.variants.find((v) => !sv.variants.some((n) => n.duration === v.duration) && orders.some((o) => o.guests.some((g) => g.items.some((i) => i.serviceId === sv.id && i.duration === v.duration))))
      if (lost) return `ลบช่วง ${lost.duration} นาทีไม่ได้ เพราะมีออเดอร์ใช้อยู่ — ปิดใช้งานบริการแทนได้`
      return save(['services'], '/services', services, sv)
    },
    deleteService: async (id) => {
      if (orders.some((o) => o.guests.some((g) => g.items.some((i) => i.serviceId === id)))) return 'มีออเดอร์ใช้บริการนี้แล้ว ลบไม่ได้ — ปิดใช้งานแทน'
      return send(['services', 'staff', 'commission'], 'DELETE', `/services/${id}`)
    },
    moveService: async (id, dir) => {
      const g = services.find((x) => x.id === id)?.groupId
      const ids = services.filter((x) => x.groupId === g).map((x) => x.id)
      const j = ids.indexOf(id) + dir
      if (j < 0 || j >= ids.length) return null
      const swap = ids[j]
      return reorder(['services'], '/services/order', services.map((x) => (x.id === id ? { id: swap } : x.id === swap ? { id } : x)))
    },
    saveGroup: (g) => save(['serviceGroups'], '/service-groups', serviceGroups, g),
    deleteGroup: (id) => send(['serviceGroups', 'addons'], 'DELETE', `/service-groups/${id}`),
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
    saveAddon: (a) => save(['addons'], '/addons', addons, a),
    deleteAddon: (id) => send(['addons'], 'DELETE', `/addons/${id}`),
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
      const draft: Order = { id: '', orderNo: '', date: todayISO(), channelId: walkinId, status: 'completed', guests: [], products: sold, payments: [], tip: 0 }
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
    moveGroup: async (id, dir) => {
      const i = serviceGroups.findIndex((x) => x.id === id)
      const j = i + dir
      if (j < 0 || j >= serviceGroups.length) return null
      const next = [...serviceGroups]
      ;[next[i], next[j]] = [next[j], next[i]]
      return reorder(['serviceGroups'], '/service-groups/order', next)
    },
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
      return change(['users'], async () => {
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
      return userGuard(old, null, users, currentUserId ?? '') ?? change(['users'], () => api('DELETE', `/users/${id}`))
    },
    channels,
    saveChannel: (c) => save(['channels'], '/channels', channels, c),
    deleteChannel: async (id) => {
      if (orders.some((o) => o.channelId === id)) return `“${channels.find((x) => x.id === id)?.name}” มีออเดอร์ใช้อยู่แล้ว ลบไม่ได้ — ปิดใช้งานแทน`
      return send(['channels'], 'DELETE', `/channels/${id}`)
    },
    payChannels,
    savePayChannel: (p) => save(['payChannels'], '/pay-channels', payChannels, p),
    deletePayChannel: async (id) => {
      if (orders.some((o) => o.payments.some((y) => y.channelId === id))) return `“${payChannels.find((x) => x.id === id)?.name}” มีรายการชำระเงินใช้อยู่แล้ว ลบไม่ได้ — ปิดใช้งานแทน`
      return send(['payChannels'], 'DELETE', `/pay-channels/${id}`)
    },
    nationalities,
    occupations,
    // ลูกค้าเก็บอ้างอิงด้วย id บน server — เปลี่ยนชื่อแล้วโหลดลูกค้าใหม่ด้วย
    saveCustomerOption: (kind, o) => save([optionKey[kind], 'customers'], optionPath[kind], kind === 'nationality' ? nationalities : occupations, o),
    deleteCustomerOption: (kind, id) => send([optionKey[kind]], 'DELETE', `${optionPath[kind]}/${id}`),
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
    saveFloor: async (f) => {
      const old = floors.find((x) => x.id === f.id)
      if (old?.active && !f.active) {
        const n = upcomingOnBeds(bedsOfFloor(f.id)).length
        if (n) return `ยังมีคิวล่วงหน้า ${n} รายการที่ใช้เตียงใน${f.name} ย้ายหรือยกเลิกก่อน`
      }
      return save(['floors'], '/floors', floors, f)
    },
    deleteFloor: (id) => send(['floors'], 'DELETE', `/floors/${id}`),
    saveRoom: async (r) => {
      const old = rooms.find((x) => x.id === r.id)
      // ปิดห้อง หรือย้ายห้องไปชั้นที่ปิดอยู่ — เตียงที่ใช้ได้อยู่จะใช้ไม่ได้ ต้องไม่มีคิวล่วงหน้าค้าง
      const after = old ? rooms.map((x) => (x.id === r.id ? r : x)) : [...rooms, r]
      const lost = beds.filter((b) => b.roomId === r.id && bedLive(b, rooms, floors) && !bedLive(b, after, floors)).map((b) => b.id)
      const n = upcomingOnBeds(lost).length
      if (n) return `ยังมีคิวล่วงหน้า ${n} รายการที่ใช้เตียงใน${r.name} ย้ายหรือยกเลิกก่อน`
      return save(['rooms'], '/rooms', rooms, r)
    },
    deleteRoom: (id) => send(['rooms'], 'DELETE', `/rooms/${id}`),
    saveBed: async (b) => {
      const old = beds.find((x) => x.id === b.id)
      const upcoming = upcomingOnBeds([b.id])
      // ปิดเตียง หรือย้ายไปห้องที่ปิดอยู่ — ใช้ไม่ได้แล้ว ต้องไม่มีคิวล่วงหน้าค้าง
      if (old && bedLive(old, rooms, floors) && !bedLive(b, rooms, floors) && upcoming.length) return `${b.name} ยังมีคิวล่วงหน้า ${upcoming.length} รายการ ย้ายหรือยกเลิกก่อน`
      if (old && old.kind !== b.kind) {
        const bad = upcoming.find((i) => !services.find((s) => s.id === i.serviceId)?.bedKinds.includes(b.kind))
        if (bad) return `เปลี่ยนเป็น${kindName(b.kind)}ไม่ได้ เพราะยังมีคิวล่วงหน้าที่บริการนั้นใช้${kindName(b.kind)}ไม่ได้`
      }
      return save(['beds'], '/beds', beds, b)
    },
    deleteBed: async (id) => {
      if (orders.some((o) => o.guests.some((g) => g.items.some((i) => i.bedId === id)))) return `${beds.find((x) => x.id === id)?.name} เคยมีออเดอร์แล้ว ลบไม่ได้ — ปิดใช้งานแทน`
      return send(['beds'], 'DELETE', `/beds/${id}`)
    },
    staffTypes,
    commissionRules,
    saveCommission: (rules, base) => send(['commission', 'services'], 'PUT', '/commission', { ...rules, base }),
    saveStaff: async (s) => {
      const old = staff.find((x) => x.id === s.id)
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
      return save(['staff'], '/staff', staff, s)
    },
    deleteStaff: async (id) => {
      const s = staff.find((x) => x.id === id)
      if (!s) return null
      if (s.working) return `${s.nickname} กำลังเข้างานอยู่ เลิกงานก่อน`
      if (orders.some((o) => o.guests.some((g) => g.items.some((i) => i.staffId === id))) || wageClears.some((c) => c.staffId === id))
        return `${s.nickname} มีประวัติงานหรือค่ามือแล้ว ลบไม่ได้ — ย้ายไปพักงานแทน`
      return send(['staff', 'commission'], 'DELETE', `/staff/${id}`)
    },
    saveStaffType: (t) => save(['staffTypes'], '/staff-types', staffTypes, t),
    deleteStaffType: (id) => send(['staffTypes', 'commission'], 'DELETE', `/staff-types/${id}`),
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
