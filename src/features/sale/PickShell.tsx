import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { baht, thaiDate, todayISO } from '@/lib/format'

/** โครงขั้นเลือกของหน้าขาย: ซ้าย = ตัวเลือก · ขวา = ผู้ซื้อ + รายการ · ล่าง = ยอดกับปุ่มชำระเงิน (จอแคบ: หัว → ตัวเลือก → รายการ) */
export function PickShell({ title, pickerLabel, picker, children, total, hint, ready, onPay }: {
  title: string
  pickerLabel: string
  picker: ReactNode
  children: ReactNode
  total: number
  /** บอกว่าทำไมยังชำระไม่ได้ */
  hint?: string
  ready: boolean
  onPay: () => void
}) {
  const navigate = useNavigate()
  const fromHere = useLocation().key !== 'default'
  return (
    <div className="flex h-full flex-col overflow-y-auto lg:grid lg:grid-cols-[23rem_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:overflow-hidden">
      <header className="order-1 m-3 mb-0 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-wood-200 bg-white p-3 lg:col-start-2 lg:row-start-1 lg:m-4 lg:mb-0">
        <Button variant="ghost" size="icon" aria-label="กลับ" title="กลับ" onClick={() => (fromHere ? navigate(-1) : navigate('/'))}><ArrowLeft /></Button>
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="text-sm text-ink/60">{thaiDate(todayISO())}</p>
      </header>

      <aside aria-label={pickerLabel} className="order-2 shrink-0 space-y-3 border-wood-200 bg-wood-50 p-3 lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:border-r">{picker}</aside>

      <div className="order-3 shrink-0 space-y-3 p-3 lg:col-start-2 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto lg:px-4">{children}</div>

      <footer className="sticky bottom-0 order-4 mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-wood-200 bg-white px-3 py-2.5 lg:col-start-2 lg:row-start-3 lg:px-4 lg:py-3">
        <div className="flex-1">
          <span className="text-sm text-ink/60">ยอดรวม </span>
          <span className="text-2xl font-bold tabular-nums">฿{baht(total)}</span>
        </div>
        {hint && <p className="text-sm text-ink/70" role="status">{hint}</p>}
        <Button size="lg" className="min-w-40" disabled={!ready} onClick={onPay}>ชำระเงิน</Button>
      </footer>
    </div>
  )
}
