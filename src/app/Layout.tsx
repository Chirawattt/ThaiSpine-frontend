import { BedDouble, ContactRound, Headset, ShieldCheck, Receipt, CalendarClock, ChartColumn, ChevronDown, HandCoins, HandHeart, PanelLeftClose, PanelLeftOpen, LogOut, ReceiptText, Settings, SlidersHorizontal, Store, TicketPercent, UserRound, UserCheck, Users, Wallet, WalletCards } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation, Navigate } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { drawerCash } from '@/lib/cashier'
import { salesEnabled } from '@/lib/features'
import { baht } from '@/lib/format'
import { roleLabel } from '@/lib/user'
import { OpenShiftModal } from '../features/cashier/OpenShiftModal'
import { useStore } from '../mock/store'

// children = เมนูย่อย กาง/หุบได้ที่ปุ่มแม่ (เริ่มต้นกางเมื่ออยู่ในหมวดนั้น) · to ของแม่ = หน้าแรกของหมวด (ใช้ตอน sidebar ย่อ), base = ส่วนต้นของ URL ทั้งหมวด
interface MenuItem {
  to: string
  label: string
  icon: typeof Settings
  base?: string
  children?: { to: string; label: string; icon: typeof Settings }[]
}

const menu: MenuItem[] = [
  { to: '/', label: 'ตารางคิว', icon: CalendarClock },
  { to: '/attendance', label: 'เข้างาน', icon: UserCheck },
  { to: '/history', label: 'ประวัติออเดอร์', icon: ReceiptText },
  { to: '/customers', label: 'ลูกค้า', icon: Users },
  { to: '/cashier', label: 'แคชเชียร์', icon: Wallet },
  { to: '/wages', label: 'ค่ามือ', icon: HandCoins },
  { to: '/reports', label: 'รายงาน', icon: ChartColumn },
  {
    to: '/settings/general',
    base: '/settings',
    label: 'ตั้งค่า',
    icon: Settings,
    // เพิ่มหมวดตั้งค่าใหม่ (ห้อง/เตียง บริการ หมอนวด ...) ที่นี่ + route ใน main.tsx
    children: [
      { to: '/settings/general', label: 'ทั่วไป', icon: SlidersHorizontal },
      { to: '/settings/store', label: 'ข้อมูลร้าน', icon: Store },
      { to: '/settings/services', label: 'บริการ', icon: HandHeart },
      ...(salesEnabled
        ? [
            { to: '/settings/promotions', label: 'โปรโมชั่น', icon: TicketPercent },
            { to: '/settings/packages', label: 'แพ็กเกจ / วอเชอร์', icon: WalletCards },
          ]
        : []),
      { to: '/settings/staff', label: 'หมอนวด', icon: UserRound },
      { to: '/settings/rooms', label: 'ห้องนวด', icon: BedDouble },
      { to: '/settings/customers', label: 'ลูกค้า', icon: ContactRound },
      { to: '/settings/receipt', label: 'ใบเสร็จ/ใบกำกับภาษี', icon: Receipt },
      { to: '/settings/channels', label: 'ช่องทางการจอง/รับเงิน', icon: Headset },
      { to: '/settings/users', label: 'สิทธิ์เข้าใช้', icon: ShieldCheck },
    ],
  },
]

const KEY = 'thaispine.sidebar'

export function Layout() {
  const { shiftPrompt, shift, withShift, users, currentUserId, canManage, logout } = useStore()
  const me = users.find((u) => u.id === currentUserId)
  const { pathname } = useLocation()
  // ผู้ใช้กาง/หุบเองเป็นหลัก ไม่งั้นกางตามหมวดที่อยู่
  const [manual, setManual] = useState<Record<string, boolean>>({})
  // จำค่าที่ผู้ใช้เลือกไว้; ครั้งแรกย่อเองถ้าจอแคบกว่า 1024px
  const [open, setOpen] = useState(() => {
    const saved = localStorage.getItem(KEY)
    return saved ? saved === 'open' : window.innerWidth >= 1024
  })
  const toggle = () =>
    setOpen((o) => {
      localStorage.setItem(KEY, o ? 'closed' : 'open')
      return !o
    })
  const Toggle = open ? PanelLeftClose : PanelLeftOpen

  if (currentUserId === null) return null
  if (!currentUserId) return <Navigate to="/login" replace />

  return (
    <div className="flex h-dvh">
      <nav
        id="sidebar"
        className={`flex shrink-0 flex-col bg-wood-900 text-wood-100 transition-[width] duration-200 ${open ? 'w-52' : 'w-16'}`}
        aria-label="เมนูหลัก"
      >
        <div className={`flex py-4 ${open ? 'items-start justify-between pr-2 pl-4' : 'flex-col items-center gap-2'}`}>
          {open ? (
            <div>
              <img src="/logo-white.png" alt="ไทยสไพน์ นวดเพื่อสุขภาพ" width={420} height={225} className="h-auto w-36" />
              <div className="mt-1 text-xs text-wood-200">สาขาหลัก</div>
            </div>
          ) : (
            <img src="/logo-mark-white.png" alt="" width={70} height={128} className="h-10 w-auto" />
          )}
          <button
            className="grid size-10 place-items-center rounded-lg text-wood-200 hover:bg-white/8 hover:text-white"
            aria-label={open ? 'ย่อเมนู' : 'ขยายเมนู'}
            aria-expanded={open}
            aria-controls="sidebar"
            title={open ? 'ย่อเมนู' : 'ขยายเมนู'}
            onClick={toggle}
          >
            <Toggle size={20} strokeWidth={1.8} />
          </button>
        </div>

        <ul className="flex-1 space-y-0.5 overflow-y-auto px-2">
          {menu.filter((m) => m.to !== '/wages' || canManage).map(({ to, base, label, icon: Icon, children }) => {
            const inGroup = !!base && (pathname === base || pathname.startsWith(`${base}/`))
            const expanded = children && open ? (manual[to] ?? inGroup) : false
            // เมนูเดี่ยว หรือ sidebar ย่อ (เมนูย่อยแสดงไม่ได้ → ไปหน้าแรกของหมวด)
            if (!children || !open) {
              return (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    title={open ? undefined : label}
                    aria-label={open ? undefined : label}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150 ${open ? '' : 'justify-center'} ${isActive || inGroup ? 'bg-white/12 font-medium text-white' : 'hover:bg-white/6'}`
                    }
                  >
                    <Icon size={19} strokeWidth={1.8} className="shrink-0" />
                    {open && <span className="truncate">{label}</span>}
                  </NavLink>
                </li>
              )
            }
            // หมวดที่มีเมนูย่อย: พื้นหลังคลุมทั้งกล่อง (แม่ + ลูก)
            return (
              <li key={to} className={`overflow-hidden rounded-lg transition-colors duration-150 ${expanded || inGroup ? 'bg-white/10' : ''}`}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`sub-${to}`}
                  onClick={() => setManual((m) => ({ ...m, [to]: !expanded }))}
                  className={`flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm transition-colors duration-150 ${inGroup ? 'font-medium text-white' : 'hover:bg-white/6'}`}
                >
                  <Icon size={19} strokeWidth={1.8} className="shrink-0" />
                  <span className="flex-1 truncate">{label}</span>
                  <ChevronDown size={16} className={`shrink-0 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {expanded && (
                  <ul id={`sub-${to}`} className="pb-1">
                    {children.map(({ to: ct, label: cl, icon: CIcon }) => (
                      <li key={ct}>
                        <NavLink
                          to={ct}
                          className={({ isActive }) =>
                            `flex min-h-10 items-center gap-2.5 pr-3 pl-10 text-sm transition-colors duration-150 ${isActive ? 'bg-white/14 font-medium text-white' : 'text-wood-200 hover:bg-white/6 hover:text-white'}`
                          }
                        >
                          <CIcon size={17} strokeWidth={1.8} className="shrink-0" />
                          <span className="truncate">{cl}</span>
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>

        {/* สถานะกะ: กดเปิดกะได้จากทุกหน้า */}
        <div className="border-t border-white/10 p-2">
          {shift ? (
            <div
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-xs ${open ? '' : 'justify-center'}`}
              title={`กะ ${shift.no} เปิดอยู่ · ลิ้นชัก ฿${baht(drawerCash(shift))}`}
            >
              <span className="size-2.5 shrink-0 rounded-full bg-leaf-600 ring-2 ring-leaf-100/30" aria-hidden />
              {open ? (
                <span>
                  <span className="block font-medium text-white">กะ {shift.no} เปิดอยู่</span>
                  <span className="text-wood-200">ลิ้นชัก ฿{baht(drawerCash(shift))}</span>
                </span>
              ) : (
                <span className="sr-only">กะ {shift.no} เปิดอยู่</span>
              )}
            </div>
          ) : (
            <button
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-xs text-honey-100 hover:bg-white/8 ${open ? '' : 'justify-center'}`}
              title="ยังไม่เปิดกะ — กดเพื่อเปิดกะ"
              onClick={() => withShift(() => {})}
            >
              <span className="size-2.5 shrink-0 rounded-full bg-honey-500" aria-hidden />
              {open ? (
                <span>
                  <span className="block font-medium">ยังไม่เปิดกะ</span>
                  <span className="text-wood-200">กดเพื่อเปิดกะ</span>
                </span>
              ) : (
                <span className="sr-only">ยังไม่เปิดกะ — เปิดกะ</span>
              )}
            </button>
          )}
        </div>

        <div className={`border-t border-white/10 py-3 text-xs ${open ? 'px-5' : 'flex justify-center'}`}>
          {open && me && <div className="truncate font-medium text-white">{me.firstName} ({roleLabel[me.role]})</div>}
          <button
            className={`mt-1 inline-flex min-h-10 items-center gap-1.5 rounded-lg text-wood-200 hover:text-white ${open ? '' : 'justify-center px-3 hover:bg-white/8'}`}
            title="ออกจากระบบ"
            aria-label="ออกจากระบบ"
            onClick={logout}
          >
            <LogOut size={16} /> {open && 'ออกจากระบบ'}
          </button>
        </div>
      </nav>
      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
      {shiftPrompt && <OpenShiftModal />}
      <Toaster position="bottom-center" />
    </div>
  )
}
