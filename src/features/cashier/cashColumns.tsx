import { ArrowDownToLine, ArrowUpFromLine, Lock, LockOpen, type LucideIcon } from 'lucide-react'
import { baht, hhmm } from '@/lib/format'
import type { CashRow, CashRowType } from '@/lib/cashier'
import type { Column } from '@/lib/table'

const typeLabel: Record<CashRowType, string> = { open: 'เปิดกะ', in: 'เงินเข้า', out: 'เงินออก', close: 'ปิดกะ' }
const typeIcon: Record<CashRowType, { Icon: LucideIcon; tone: string }> = {
  open: { Icon: LockOpen, tone: 'text-ink/50' },
  in: { Icon: ArrowDownToLine, tone: 'text-leaf-600' },
  out: { Icon: ArrowUpFromLine, tone: 'text-danger' },
  close: { Icon: Lock, tone: 'text-ink/50' },
}
const typeOrder = Object.keys(typeLabel)
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}฿${baht(Math.abs(n))}`

// คอลัมน์รายการเงินสดของกะ ใช้ทั้งหน้ากะปัจจุบันและรายละเอียดกะในประวัติ
export const cashColumns: Column<CashRow>[] = [
  { key: 'time', label: 'เวลา', fixed: true, className: 'whitespace-nowrap', sort: (r) => r.i, csv: (r) => hhmm(r.at), cell: (r) => `${hhmm(r.at)} น.` },
  { key: 'type', label: 'ประเภท', sort: (r) => typeOrder.indexOf(r.type), csv: (r) => typeLabel[r.type],
    cell: (r) => {
      const { Icon, tone } = typeIcon[r.type]
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Icon className={`size-4 ${tone}`} aria-hidden />
          {typeLabel[r.type]}
        </span>
      )
    } },
  { key: 'category', label: 'หมวดหมู่', sort: (r) => r.category, csv: (r) => r.category, cell: (r) => r.category },
  { key: 'note', label: 'รายละเอียด', className: 'max-w-64 truncate', sort: (r) => r.note, csv: (r) => r.note, cell: (r) => <span title={r.note}>{r.note || '—'}</span> },
  { key: 'amount', label: 'จำนวน', csvLabel: 'จำนวน (บาท)', right: true, className: 'font-medium', sort: (r) => r.amount ?? 0, csv: (r) => (r.amount === null ? '' : r.amount / 100),
    cell: (r) => (r.amount === null ? <span className="text-ink/35">—</span> : <span className={r.amount >= 0 ? 'text-leaf-600' : 'text-danger'}>{signed(r.amount)}</span>) },
  { key: 'balance', label: 'ยอดในลิ้นชัก', csvLabel: 'ยอดในลิ้นชัก (บาท)', right: true, sort: (r) => r.balance, csv: (r) => r.balance / 100, cell: (r) => `฿${baht(r.balance)}` },
]
