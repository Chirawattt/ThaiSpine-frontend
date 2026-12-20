import { ArrowDownToLine, ArrowUpFromLine, Lock, LockOpen, type LucideIcon } from 'lucide-react'
import { baht, hhmm } from '@/lib/format'
import type { CashRow, CashRowType } from '@/lib/cashier'
import type { Column } from '@/lib/table'

const typeLabel: Record<CashRowType, string> = { open: 'เปิดกะ', in: 'เงินเข้า', out: 'เงินออก', close: 'ปิดกะ' }
// วงกลมสีทึบ + ตัวหนังสือสีเดียวกัน: กวาดตาแยกประเภทได้โดยไม่ต้องอ่าน
const typeStyle: Record<CashRowType, { Icon: LucideIcon; dot: string; text: string }> = {
  open: { Icon: LockOpen, dot: 'bg-honey-500', text: 'text-honey-600' },
  in: { Icon: ArrowDownToLine, dot: 'bg-leaf-600', text: 'text-leaf-600' },
  out: { Icon: ArrowUpFromLine, dot: 'bg-danger', text: 'text-danger' },
  close: { Icon: Lock, dot: 'bg-ink', text: 'text-ink' },
}
const typeOrder = Object.keys(typeLabel)
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}฿${baht(Math.abs(n))}`

// คอลัมน์รายการเงินสดของกะ ใช้ทั้งหน้ากะปัจจุบันและรายละเอียดกะในประวัติ
export const cashColumns: Column<CashRow>[] = [
  { key: 'time', label: 'เวลา', fixed: true, className: 'whitespace-nowrap', sort: (r) => r.i, csv: (r) => hhmm(r.at), cell: (r) => `${hhmm(r.at)} น.` },
  { key: 'type', label: 'ประเภท', sort: (r) => typeOrder.indexOf(r.type), csv: (r) => typeLabel[r.type],
    cell: (r) => {
      const { Icon, dot, text } = typeStyle[r.type]
      return (
        <span className={`inline-flex items-center gap-2 font-semibold whitespace-nowrap ${text}`}>
          <span className={`flex size-6 items-center justify-center rounded-full text-white ${dot}`}>
            <Icon className="size-3.5" aria-hidden />
          </span>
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
