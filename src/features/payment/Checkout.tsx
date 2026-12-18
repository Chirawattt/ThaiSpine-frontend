import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { baht } from '@/lib/format'
import { BillAdjust, BillTotals, PayRows } from './BillParts'
import type { Bill } from './useBill'

export const card = 'rounded-xl border border-wood-200 bg-white p-4'

/** โครงหน้าชำระเงิน (บริการและสินค้า): ซ้าย = รายการ ส่วนลด หมายเหตุ · ขวา = ช่องทาง สรุปยอด ปุ่ม */
export function Checkout({ bill, header, children, note, onNote, partial, sent, onConfirm }: {
  bill: Bill
  header: ReactNode
  /** การ์ดรายการของบิล */
  children: ReactNode
  note: string
  onNote: (v: string) => void
  /** มีปุ่มชำระบางส่วน (บิลขายสินค้าไม่มี — ยังค้างจ่ายไม่ได้) */
  partial?: boolean
  sent: boolean
  onConfirm: () => void
}) {
  return (
    <div className="flex h-full flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(22rem,30rem)] lg:grid-rows-[minmax(0,1fr)_auto] lg:overflow-hidden">
      <div className="shrink-0 space-y-3 p-3 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:p-4">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-wood-200 bg-white p-3">{header}</header>
        {children}
        {/* ซื้อแพ็กเกจ/วอเชอร์ ใช้ส่วนลดหรือโค้ดไม่ได้ และยอดต้องตรงราคา */}
        {!bill.buying && <section className={card} aria-label="ส่วนลดและทิป"><BillAdjust bill={bill} /></section>}
        <section className={card}>
          <label htmlFor="pay-note" className="text-sm font-medium">หมายเหตุการชำระเงิน</label>
          <Textarea id="pay-note" className="mt-1" rows={2} maxLength={200} value={note} onChange={(e) => onNote(e.target.value)} />
        </section>
      </div>

      <section aria-label="ช่องทางชำระ" className="shrink-0 space-y-3 border-wood-200 bg-wood-50 p-3 lg:col-start-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:p-4">
        <h2 className="font-semibold">เลือกช่องทางชำระ</h2>
        <PayRows bill={bill} />
      </section>

      {/* จอแคบ: สรุปยอดไหลตามหน้า เหลือแค่ยอดกับปุ่มที่ติดด้านล่าง */}
      <div className="contents lg:col-start-2 lg:row-start-2 lg:block lg:border-t lg:border-l lg:border-wood-200">
        <div className="shrink-0 px-3 py-2 lg:px-4"><BillTotals bill={bill} /></div>
        <footer className="sticky bottom-0 shrink-0 space-y-2 border-t border-wood-200 bg-white px-3 py-2.5 lg:px-4 lg:py-3">
          <p className="flex items-baseline justify-between">
            <span className="font-medium">ต้องชำระ</span>
            <span className="text-2xl font-bold tabular-nums">฿{baht(bill.due)}</span>
          </p>
          {partial && bill.tipAmount > 0 && bill.sum < bill.due && <p className="text-sm text-ink/60">ชำระบางส่วนใส่ทิปไม่ได้</p>}
          <div className="flex gap-2">
            {partial && <Button variant="outline" size="lg" className="flex-1" disabled={sent || bill.kind !== 'partial'} onClick={onConfirm}>ชำระบางส่วน</Button>}
            <Button size="lg" className="flex-[2]" disabled={sent || bill.kind !== 'full'} onClick={onConfirm}>
              {bill.due === 0 && bill.covered > 0 ? 'ยืนยันตัดยอด' : 'ยืนยันรับเงิน'}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}
