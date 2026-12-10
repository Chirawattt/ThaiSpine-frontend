import { useState } from 'react'
import { ColumnMenu, DataTable } from '@/components/DataTable'
import { Modal } from '@/components/Modal'
import { baht, hhmm, thaiDateShort } from '@/lib/format'
import { cashRows, shiftRound } from '@/lib/cashier'
import { downloadCsv, useDataTable, type Column } from '@/lib/table'
import { useStore } from '../../mock/store'
import type { Shift } from '../../types'
import { Button } from '@/components/ui/button'
import { CircleCheck, Download, TriangleAlert } from 'lucide-react'
import { cashColumns } from './cashColumns'

const diffOf = (s: Shift) => (s.closeCounted ?? 0) - (s.closeExpected ?? 0)
const diffCell = (s: Shift) => {
  const d = diffOf(s)
  return d === 0 ? (
    <span className="inline-flex items-center gap-1 text-leaf-600"><CircleCheck className="size-4" aria-hidden /> ตรงกัน</span>
  ) : (
    <span className="inline-flex items-center gap-1 font-medium text-danger"><TriangleAlert className="size-4" aria-hidden /> {d > 0 ? '+' : ''}{baht(d)}</span>
  )
}

const columns: Column<Shift>[] = [
  { key: 'no', label: 'รหัสกะ', fixed: true, sort: (s) => s.no, csv: (s) => s.no, cell: (s) => <button className="font-medium hover:underline">{s.no}</button> },
  { key: 'date', label: 'วันที่', className: 'whitespace-nowrap', sort: (s) => s.date, csv: (s) => thaiDateShort(s.date), cell: (s) => thaiDateShort(s.date) },
  { key: 'round', label: 'รอบที่', sort: shiftRound, csv: shiftRound, cell: (s) => `รอบที่ ${shiftRound(s)}` },
  { key: 'open', label: 'เปิด', sort: (s) => s.openedAt, csv: (s) => hhmm(s.openedAt), cell: (s) => `${hhmm(s.openedAt)} น.` },
  { key: 'close', label: 'ปิด', sort: (s) => s.closedAt ?? 0, csv: (s) => hhmm(s.closedAt ?? 0), cell: (s) => `${hhmm(s.closedAt ?? 0)} น.` },
  { key: 'counted', label: 'ยอดเปิดกะ', csvLabel: 'ยอดเปิดกะ (บาท)', right: true, sort: (s) => s.counted, csv: (s) => s.counted / 100, cell: (s) => `฿${baht(s.counted)}` },
  { key: 'expected', label: 'ยอดที่ควรมี', csvLabel: 'ยอดที่ควรมี (บาท)', right: true, sort: (s) => s.closeExpected ?? 0, csv: (s) => (s.closeExpected ?? 0) / 100, cell: (s) => `฿${baht(s.closeExpected ?? 0)}` },
  { key: 'closeCounted', label: 'ยอดปิดกะ', csvLabel: 'ยอดปิดกะ (บาท)', right: true, className: 'font-medium', sort: (s) => s.closeCounted ?? 0, csv: (s) => (s.closeCounted ?? 0) / 100, cell: (s) => `฿${baht(s.closeCounted ?? 0)}` },
  { key: 'diff', label: 'ส่วนต่าง', csvLabel: 'ส่วนต่าง (บาท)', right: true, sort: diffOf, csv: (s) => diffOf(s) / 100, cell: diffCell },
  { key: 'note', label: 'หมายเหตุปิดกะ', className: 'max-w-56 truncate', sort: (s) => s.closeNote ?? '', csv: (s) => s.closeNote ?? '', cell: (s) => <span title={s.closeNote}>{s.closeNote || '—'}</span> },
]

export function ShiftHistory() {
  const { shifts } = useStore()
  const [selected, setSelected] = useState<string | null>(null)
  const table = useDataTable(columns, shifts, { storageKey: 'thaispine.shifts.hidden', sortKey: 'no', dir: -1 })
  const open = shifts.find((s) => s.no === selected)

  if (shifts.length === 0) return <div className="rounded-xl border border-dashed border-wood-200 bg-white px-6 py-10 text-center text-sm text-ink/60">ยังไม่มีประวัติกะ</div>
  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm text-ink/60">กดที่กะเพื่อดูรายการเงินเข้า/ออกทั้งหมดของกะนั้น</p>
        <div className="flex gap-2">
          <ColumnMenu table={table} />
          <Button variant="outline" onClick={() => downloadCsv('ประวัติกะแคชเชียร์.csv', table)}>
            <Download /> ดาวน์โหลด Excel
          </Button>
        </div>
      </div>
      <DataTable table={table} rowKey={(s) => s.no} onRowClick={(s) => setSelected(s.no)} />
      {open && <ShiftDetail shift={open} onClose={() => setSelected(null)} />}
    </>
  )
}

function ShiftDetail({ shift, onClose }: { shift: Shift; onClose: () => void }) {
  const table = useDataTable(cashColumns, cashRows(shift), { storageKey: 'thaispine.shift-detail.hidden', sortKey: 'time' })
  return (
    <Modal title={`กะ ${shift.no}`} onClose={onClose} wide>
      <div className="space-y-3 p-5">
        <p className="text-sm text-ink/60">
          {thaiDateShort(shift.date)} · เปิด {hhmm(shift.openedAt)} น. ปิด {hhmm(shift.closedAt ?? 0)} น. · ส่วนต่างตอนปิดกะ{' '}
          <span className="font-medium">{diffCell(shift)}</span>
        </p>
        <DataTable table={table} rowKey={(r) => r.id} />
      </div>
    </Modal>
  )
}
