import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Download, Search, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { baht, hhmm, orderItems, orderTotal, paymentStatus, thaiDateShort, todayISO } from '@/lib/format'
import { methodLabel, paymentLabel, statusDot, statusLabel } from '@/lib/labels'
import { channels, services } from '@/mock/data'
import { useStore } from '@/mock/store'
import type { Order, OrderStatus, PaymentStatus, Staff } from '@/types'
import { OrderDrawer } from '../board/OrderDrawer'
import { PaymentModal } from '../payment/PaymentModal'
import { RangePicker } from './RangePicker'

const ALL = 'all'
const uniq = (xs: string[]) => [...new Set(xs)]
const HIDDEN_KEY = 'thaispine.history.hidden'

function toRow(o: Order, staff: Staff[]) {
  const items = orderItems(o)
  const start = Math.min(...items.map((i) => i.start))
  return {
    o,
    start,
    when: `${thaiDateShort(o.date)} ${hhmm(start)}`,
    names: o.guests.map((g) => g.name).join(', '),
    phone: o.phone ?? '',
    services: uniq(items.map((i) => services.find((s) => s.id === i.serviceId)!.name)).join(', '),
    therapists: uniq(items.map((i) => staff.find((s) => s.id === i.staffId)?.nickname ?? 'ยังไม่ระบุ')).join(', '),
    channel: channels.find((c) => c.id === o.channelId)!.name + (o.agencyRef ? ` ${o.agencyRef}` : ''),
    methods: uniq(o.payments.map((p) => methodLabel[p.method])).join(', '),
    total: orderTotal(o),
    pay: paymentStatus(o),
  }
}
type Row = ReturnType<typeof toRow>

const statusOrder = Object.keys(statusLabel)
const payOrder = Object.keys(paymentLabel)
const live = (r: Row) => r.o.status !== 'cancelled' && r.o.status !== 'no_show'

// คอลัมน์กำหนดที่เดียว ใช้ทั้งหัวตาราง การเรียง และไฟล์ Excel
const columns: { key: string; label: string; sort: (r: Row) => string | number; csv: (r: Row) => string | number; cell: (r: Row) => ReactNode; className?: string; right?: boolean; fixed?: boolean }[] = [
  { key: 'orderNo', label: 'รหัสออเดอร์', fixed: true, sort: (r) => r.o.orderNo, csv: (r) => r.o.orderNo,
    // ปุ่มให้กดด้วยคีย์บอร์ดได้; คลิกทั้งแถวก็เปิดเหมือนกัน
    cell: (r) => <button className="font-medium hover:underline">{r.o.orderNo}</button> },
  { key: 'when', label: 'วัน-เวลา', className: 'whitespace-nowrap', sort: (r) => `${r.o.date} ${String(r.start).padStart(4, '0')}`, csv: (r) => r.when, cell: (r) => r.when },
  { key: 'names', label: 'ลูกค้า', className: 'max-w-44 truncate', sort: (r) => r.names, csv: (r) => r.names, cell: (r) => <span title={r.names}>{r.names}</span> },
  { key: 'phone', label: 'เบอร์โทร', sort: (r) => r.phone, csv: (r) => r.phone, cell: (r) => r.phone || '—' },
  { key: 'services', label: 'บริการ', className: 'max-w-48 truncate', sort: (r) => r.services, csv: (r) => r.services, cell: (r) => <span title={r.services}>{r.services}</span> },
  { key: 'therapists', label: 'หมอนวด', className: 'max-w-36 truncate', sort: (r) => r.therapists, csv: (r) => r.therapists, cell: (r) => <span title={r.therapists}>{r.therapists}</span> },
  { key: 'channel', label: 'ช่องทางจอง', sort: (r) => r.channel, csv: (r) => r.channel, cell: (r) => r.channel },
  { key: 'methods', label: 'ช่องทางชำระ', sort: (r) => r.methods, csv: (r) => r.methods, cell: (r) => r.methods || '—' },
  { key: 'total', label: 'ยอด', right: true, className: 'font-medium', sort: (r) => r.total, csv: (r) => r.total / 100, cell: (r) => `฿${baht(r.total)}` },
  { key: 'status', label: 'สถานะ', sort: (r) => statusOrder.indexOf(r.o.status), csv: (r) => statusLabel[r.o.status],
    cell: (r) => (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span className={`size-2 rounded-full ${statusDot[r.o.status] ?? 'bg-zinc-400'}`} aria-hidden />
        {statusLabel[r.o.status]}
      </span>
    ) },
  { key: 'pay', label: 'การชำระ', sort: (r) => payOrder.indexOf(r.pay), csv: (r) => paymentLabel[r.pay],
    cell: (r) => (
      <span className={`rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${(r.pay === 'unpaid' || r.pay === 'partial') && live(r) ? 'font-medium ring-1 ring-ink/25' : 'text-ink/55'}`}>
        {paymentLabel[r.pay]}
      </span>
    ) },
]

export function HistoryPage() {
  const { orders, staff, withShift } = useStore()
  const today = todayISO()
  const [range, setRange] = useState({ from: today, to: today })
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(ALL)
  const [pay, setPay] = useState(ALL)
  const [channel, setChannel] = useState(ALL)
  const [staffId, setStaffId] = useState(ALL)
  const [selected, setSelected] = useState<string | null>(null)
  const [paying, setPaying] = useState<string | null>(null)
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: 'when', dir: 1 })
  // จำคอลัมน์ที่ซ่อนไว้ในเครื่องนี้
  const [hidden, setHidden] = useState<string[]>(() => JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]'))
  const toggleColumn = (key: string) => {
    const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]
    setHidden(next)
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(next))
  }
  const shown = columns.filter((c) => !hidden.includes(c.key))
  const sortBy = (key: string) => setSort((s) => ({ key, dir: s.key === key ? (-s.dir as 1 | -1) : 1 }))

  const query = q.trim().toLowerCase()
  const rows = orders
    .filter((o) => o.date >= range.from && o.date <= range.to)
    .filter((o) => status === ALL || o.status === status)
    .filter((o) => pay === ALL || paymentStatus(o) === pay)
    .filter((o) => channel === ALL || o.channelId === channel)
    .filter((o) => staffId === ALL || orderItems(o).some((i) => i.staffId === staffId))
    .filter((o) => !query || [o.orderNo, o.phone ?? '', ...o.guests.map((g) => g.name)].some((t) => t.toLowerCase().includes(query)))
    .map((o) => toRow(o, staff))
  const sortCol = columns.find((c) => c.key === sort.key)!
  const byWhen = columns.find((c) => c.key === 'when')!.sort
  const cmp = (x: string | number, y: string | number) => (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'th'))
  rows.sort((a, b) => sort.dir * cmp(sortCol.sort(a), sortCol.sort(b)) || cmp(byWhen(a), byWhen(b)))

  const sales = rows.filter(live).reduce((s, r) => s + r.total, 0)
  const filtered = q !== '' || [status, pay, channel, staffId].some((v) => v !== ALL)
  const clear = () => {
    setQ('')
    ;[setStatus, setPay, setChannel, setStaffId].forEach((f) => f(ALL))
  }

  const exportCsv = () => {
    // ขึ้นต้นด้วย = + - @ → Excel อาจตีเป็นสูตร จึงเติม ' นำหน้า
    const cell = (v: string | number) => {
      const s = String(v)
      return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
    }
    // ไฟล์มีเฉพาะคอลัมน์ที่แสดงอยู่ เรียงตามตาราง
    const head = shown.map((c) => (c.key === 'total' ? 'ยอด (บาท)' : c.label))
    const body = rows.map((r) => shown.map((c) => c.csv(r)))
    const csv = '﻿' + [head, ...body].map((line) => line.map(cell).join(',')).join('\r\n') // BOM ให้ Excel อ่านภาษาไทยได้
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `orders_${range.from}_${range.to}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-wood-200 bg-white px-5 py-2.5">
        <h1 className="text-xl font-semibold">ประวัติออเดอร์</h1>
        <RangePicker from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        <Button variant="outline" className="ml-auto" disabled={!rows.length} onClick={exportCsv}>
          <Download /> ดาวน์โหลด Excel
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
            <Input className="pl-9" placeholder="ค้นหาชื่อ เบอร์ หรือรหัสออเดอร์" aria-label="ค้นหาออเดอร์" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Filter label="สถานะ" value={status} onChange={setStatus} options={(Object.keys(statusLabel) as OrderStatus[]).map((k) => [k, statusLabel[k]])} />
          <Filter label="การชำระ" value={pay} onChange={setPay} options={(Object.keys(paymentLabel) as PaymentStatus[]).map((k) => [k, paymentLabel[k]])} />
          <Filter label="ช่องทาง" value={channel} onChange={setChannel} options={channels.map((c) => [c.id, c.name])} />
          <Filter label="หมอนวด" value={staffId} onChange={setStaffId} options={staff.map((s) => [s.id, s.nickname])} />
          {filtered && (
            <Button variant="ghost" className="text-ink/60" onClick={clear}>
              <X /> ล้างตัวกรอง
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="ml-auto">
                <Columns3 /> คอลัมน์{hidden.length > 0 && <span className="text-ink/55">(ซ่อน {hidden.length})</span>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>แสดงคอลัมน์</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {columns.filter((c) => !c.fixed).map((c) => (
                <DropdownMenuCheckboxItem key={c.key} checked={!hidden.includes(c.key)} onCheckedChange={() => toggleColumn(c.key)} onSelect={(e) => e.preventDefault()}>
                  {c.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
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
          <div className="rounded-xl border border-wood-200 bg-white">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {shown.map((c) => {
                    const active = sort.key === c.key
                    const Icon = !active ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown
                    return (
                      <TableHead key={c.key} className={c.right ? 'text-right' : ''} aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                        <button
                          className={`-mx-2 inline-flex min-h-9 items-center gap-1 rounded-md px-2 hover:bg-muted ${active ? 'font-semibold text-ink' : 'text-ink/55'}`}
                          onClick={() => sortBy(c.key)}
                        >
                          {c.label}
                          <Icon className={`size-3.5 ${active ? '' : 'opacity-40'}`} aria-hidden />
                        </button>
                      </TableHead>
                    )
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.o.id} className={`h-12 cursor-pointer ${r.o.status === 'cancelled' ? 'text-ink/45' : ''}`} onClick={() => setSelected(r.o.id)}>
                    {shown.map((c) => (
                      <TableCell key={c.key} className={`${c.className ?? ''} ${c.right ? 'text-right' : ''}`}>{c.cell(r)}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {selected && <OrderDrawer orderId={selected} onClose={() => setSelected(null)} onPay={(id) => withShift(() => setPaying(id))} />}
      {paying && <PaymentModal orderId={paying} onClose={() => setPaying(null)} />}
    </div>
  )
}

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={value === ALL ? '' : 'border-wood-600 bg-wood-50 font-medium'}>
        <span className="text-ink/55">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>ทั้งหมด</SelectItem>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
