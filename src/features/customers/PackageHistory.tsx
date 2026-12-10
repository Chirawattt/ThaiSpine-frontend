import { useState, type ReactNode } from 'react'
import { ColumnMenu, DataTable, FilterSelect } from '@/components/DataTable'
import { baht, thaiDateShort } from '@/lib/format'
import { ALL, useDataTable, type Column } from '@/lib/table'
import type { CustomerPackage, PackageKind } from '@/types'

type Status = 'active' | 'used_up' | 'expired'
const kindLabel: Record<PackageKind, string> = { cash: 'แทนเงินสด', times: 'จำนวนครั้ง', hours: 'ชั่วโมงบริการ', percent: 'ส่วนลด (%)' }
const statusLabel: Record<Status, string> = { active: 'ใช้งานอยู่', used_up: 'ใช้หมดแล้ว', expired: 'หมดอายุ' }
const statusDot: Record<Status, string> = { active: 'bg-leaf-600', used_up: 'bg-zinc-400', expired: 'bg-danger' }
const statusOrder = Object.keys(statusLabel)

const hours = (min: number) => `${Math.floor(min / 60)} ชม.${min % 60 ? ` ${min % 60} นาที` : ''}`
const qty = (p: CustomerPackage, n: number) => (p.kind === 'cash' ? `฿${baht(n)}` : p.kind === 'hours' ? hours(n) : `${n} ครั้ง`)
// ส่วนลด %: "จำนวน" คือเปอร์เซ็นต์ที่ลด ส่วน "คงเหลือ" คือจำนวนครั้งที่ยังใช้สิทธิ์ได้
const total = (p: CustomerPackage) => (p.kind === 'percent' ? `${p.total}%` : qty(p, p.total))
// ใช้หมดก่อนหมดอายุ: แพ็กเกจที่ใช้ครบแล้วไม่ถือว่าหมดอายุ
const statusOf = (p: CustomerPackage, today: string): Status => (p.left <= 0 ? 'used_up' : p.expiresAt < today ? 'expired' : 'active')

type Row = { p: CustomerPackage; status: Status }
const columns: Column<Row>[] = [
  { key: 'name', label: 'ชื่อแพ็กเกจ', fixed: true, className: 'font-medium', sort: (r) => r.p.name, csv: (r) => r.p.name, cell: (r) => r.p.name },
  { key: 'kind', label: 'ประเภท', sort: (r) => r.p.kind, csv: (r) => kindLabel[r.p.kind], cell: (r) => kindLabel[r.p.kind] },
  { key: 'boughtAt', label: 'วันที่ซื้อ', className: 'whitespace-nowrap', sort: (r) => r.p.boughtAt, csv: (r) => thaiDateShort(r.p.boughtAt), cell: (r) => thaiDateShort(r.p.boughtAt) },
  { key: 'expiresAt', label: 'วันที่หมดอายุ', className: 'whitespace-nowrap', sort: (r) => r.p.expiresAt, csv: (r) => thaiDateShort(r.p.expiresAt), cell: (r) => thaiDateShort(r.p.expiresAt) },
  { key: 'total', label: 'จำนวน', right: true, sort: (r) => r.p.total, csv: (r) => total(r.p), cell: (r) => total(r.p) },
  { key: 'left', label: 'ยอดคงเหลือ', right: true, className: 'font-medium', sort: (r) => r.p.left, csv: (r) => qty(r.p, r.p.left), cell: (r) => qty(r.p, r.p.left) },
  { key: 'status', label: 'สถานะ', sort: (r) => statusOrder.indexOf(r.status), csv: (r) => statusLabel[r.status],
    cell: (r) => (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span className={`size-2 rounded-full ${statusDot[r.status]}`} aria-hidden />
        {statusLabel[r.status]}
      </span>
    ) },
]

/** tabs = ปุ่มสลับมุมมองของหน้าแม่ วางไว้แถวเดียวกับตัวกรอง */
export function PackageHistory({ packages, today, tabs }: { packages: CustomerPackage[]; today: string; tabs: ReactNode }) {
  const [kind, setKind] = useState(ALL)
  const [status, setStatus] = useState(ALL)
  const rows = packages.map((p) => ({ p, status: statusOf(p, today) })).filter((r) => (kind === ALL || r.p.kind === kind) && (status === ALL || r.status === status))
  const table = useDataTable(columns, rows, { storageKey: 'thaispine.customer-packages.hidden', sortKey: 'boughtAt', dir: -1 })

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {tabs}
        {packages.length > 0 && (
          <>
            <FilterSelect label="ประเภท" value={kind} onChange={setKind} options={Object.entries(kindLabel)} />
            <FilterSelect label="สถานะ" value={status} onChange={setStatus} options={Object.entries(statusLabel)} />
            <div className="ml-auto">
              <ColumnMenu table={table} />
            </div>
          </>
        )}
      </div>
      {packages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-wood-200 bg-white px-6 py-10 text-center text-sm text-ink/60">ลูกค้ายังไม่เคยซื้อแพ็กเกจ</div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-wood-200 bg-white px-6 py-10 text-center text-sm text-ink/60">ไม่พบแพ็กเกจตามตัวกรอง</div>
      ) : (
        <DataTable table={table} rowKey={(r) => r.p.id} rowClassName={(r) => (r.status === 'active' ? '' : 'text-ink/55')} />
      )}
    </>
  )
}
