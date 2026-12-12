import { Download, Search, X } from 'lucide-react'
import { useState } from 'react'
import { ColumnMenu, DataTable, FilterSelect } from '@/components/DataTable'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { baht, orderItems, paymentStatus, redeemedTotal, todayISO } from '@/lib/format'
import { paymentLabel, statusLabel } from '@/lib/labels'
import { ALL, downloadCsv, useDataTable } from '@/lib/table'
import { channels } from '@/mock/data'
import { useStore } from '@/mock/store'
import type { OrderStatus, PaymentStatus } from '@/types'
import { OrderDrawer } from '../board/OrderDrawer'
import { PaymentModal } from '../payment/PaymentModal'
import { live, orderColumns, toRow } from './orderColumns'
import { RangePicker } from './RangePicker'

export function HistoryPage() {
  const { orders, staff, services, withShift } = useStore()
  const today = todayISO()
  const [range, setRange] = useState({ from: today, to: today })
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(ALL)
  const [pay, setPay] = useState(ALL)
  const [channel, setChannel] = useState(ALL)
  const [staffId, setStaffId] = useState(ALL)
  const [selected, setSelected] = useState<string | null>(null)
  const [paying, setPaying] = useState<string | null>(null)

  const query = q.trim().toLowerCase()
  const rows = orders
    .filter((o) => o.date >= range.from && o.date <= range.to)
    .filter((o) => status === ALL || o.status === status)
    .filter((o) => pay === ALL || paymentStatus(o) === pay)
    .filter((o) => channel === ALL || o.channelId === channel)
    .filter((o) => staffId === ALL || orderItems(o).some((i) => i.staffId === staffId))
    .filter((o) => !query || [o.orderNo, o.phone ?? '', ...o.guests.map((g) => g.name)].some((t) => t.toLowerCase().includes(query)))
    .map((o) => toRow(o, staff, services))
  const table = useDataTable(orderColumns, rows, { storageKey: 'thaispine.history.hidden', sortKey: 'when' })

  // ยอดที่ตัดแพ็กเกจนับไปแล้วตอนขายแพ็กเกจ
  const sales = rows.filter(live).reduce((s, r) => s + r.total - redeemedTotal(r.o), 0)
  const filtered = q !== '' || [status, pay, channel, staffId].some((v) => v !== ALL)
  const clear = () => {
    setQ('')
    ;[setStatus, setPay, setChannel, setStaffId].forEach((f) => f(ALL))
  }

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-5">
        <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold">ประวัติออเดอร์</h1>
          <RangePicker from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
          <Button variant="outline" className="ml-auto" disabled={!rows.length} onClick={() => downloadCsv(`orders_${range.from}_${range.to}.csv`, table)}>
            <Download /> ดาวน์โหลด Excel
          </Button>
        </header>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
            <Input className="pl-9" placeholder="ค้นหาชื่อ เบอร์ หรือรหัสออเดอร์" aria-label="ค้นหาออเดอร์" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <FilterSelect label="สถานะ" value={status} onChange={setStatus} options={(Object.keys(statusLabel) as OrderStatus[]).map((k) => [k, statusLabel[k]])} />
          <FilterSelect label="การชำระ" value={pay} onChange={setPay} options={(Object.keys(paymentLabel) as PaymentStatus[]).map((k) => [k, paymentLabel[k]])} />
          <FilterSelect label="ช่องทาง" value={channel} onChange={setChannel} options={channels.map((c) => [c.id, c.name])} />
          <FilterSelect label="หมอนวด" value={staffId} onChange={setStaffId} options={staff.map((s) => [s.id, s.nickname])} />
          {filtered && (
            <Button variant="ghost" className="text-ink/60" onClick={clear}>
              <X /> ล้างตัวกรอง
            </Button>
          )}
          <div className="ml-auto">
            <ColumnMenu table={table} />
          </div>
        </div>

        <p className="mb-2 text-sm text-ink/60" aria-live="polite">
          {rows.length} ออเดอร์ · ยอดขาย <span className="font-semibold text-ink">฿{baht(sales)}</span>
          <span className="text-ink/45"> (ไม่รวมยกเลิก/ไม่มา)</span>
        </p>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-wood-200 bg-white px-6 py-12 text-center">
            <p className="font-medium">ไม่พบออเดอร์</p>
            <p className="mt-1 text-sm text-ink/60">{filtered ? 'ลองล้างตัวกรอง หรือเปลี่ยนช่วงวันที่' : 'ช่วงวันที่นี้ยังไม่มีออเดอร์ ลองเลือกช่วงอื่น'}</p>
          </div>
        ) : (
          <DataTable table={table} rowKey={(r) => r.o.id} onRowClick={(r) => setSelected(r.o.id)} rowClassName={(r) => (r.o.status === 'cancelled' ? 'text-ink/45' : '')} />
        )}
      </div>

      {selected && <OrderDrawer orderId={selected} onClose={() => setSelected(null)} onPay={(id) => withShift(() => setPaying(id))} />}
      {paying && <PaymentModal orderId={paying} onClose={() => setPaying(null)} />}
    </div>
  )
}
