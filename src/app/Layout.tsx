import { CalendarClock, ChartColumn, HandCoins, PanelLeftClose, PanelLeftOpen, ReceiptText, Repeat, Settings, UserCheck, Users, Wallet } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { drawerCash } from '@/lib/cashier'
import { baht } from '@/lib/format'
import { OpenShiftModal } from '../features/cashier/OpenShiftModal'
import { useStore } from '../mock/store'

const menu = [
  { to: '/', label: 'ตารางคิว', icon: CalendarClock },
  { to: '/attendance', label: 'เข้างาน', icon: UserCheck },
  { to: '/history', label: 'ประวัติออเดอร์', icon: ReceiptText },
  { to: '/customers', label: 'ลูกค้า', icon: Users },
  { to: '/cashier', label: 'แคชเชียร์', icon: Wallet },
  { to: '/wages', label: 'ค่ามือ', icon: HandCoins },
  { to: '/reports', label: 'รายงาน', icon: ChartColumn },
  { to: '/settings', label: 'ตั้งค่า', icon: Settings },
]

const KEY = 'thaispine.sidebar'

export function Layout() {
  const { shiftPrompt, shift, withShift } = useStore()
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

  return (
    <div className="flex h-dvh">
      <nav
        id="sidebar"
        className={`flex shrink-0 flex-col bg-wood-900 text-wood-100 transition-[width] duration-200 ${open ? 'w-52' : 'w-16'}`}
        aria-label="เมนูหลัก"
      >
        <div className={`flex items-center py-4 ${open ? 'justify-between pr-2 pl-5' : 'justify-center'}`}>
          {open && (
            <div>
              <div className="text-lg font-bold text-white">
                Thai<span className="text-honey-500">Spine</span>
              </div>
              <div className="text-xs text-wood-200">สาขาหลัก</div>
            </div>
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
          {menu.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end
                title={open ? undefined : label}
                aria-label={open ? undefined : label}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150 ${open ? '' : 'justify-center'} ${isActive ? 'bg-white/12 font-medium text-white' : 'hover:bg-white/6'}`
                }
              >
                <Icon size={19} strokeWidth={1.8} className="shrink-0" />
                {open && <span className="truncate">{label}</span>}
              </NavLink>
            </li>
          ))}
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
          {open && <div className="font-medium text-white">น้ำ (ผู้จัดการ)</div>}
          <button
            className={`mt-1 inline-flex min-h-10 items-center gap-1.5 rounded-lg text-wood-200 hover:text-white ${open ? '' : 'justify-center px-3 hover:bg-white/8'}`}
            title="สลับผู้ใช้"
            aria-label="สลับผู้ใช้"
          >
            <Repeat size={16} /> {open && 'สลับผู้ใช้'}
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
