import { Download } from 'lucide-react'
import { DataTable } from '@/components/DataTable'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { thaiDateShort, todayISO } from '@/lib/format'
import { valueText } from '@/lib/package'
import { downloadCsv, useDataTable, type Column } from '@/lib/table'
import { useStore } from '@/mock/store'
import type { Voucher, VoucherCampaign } from '@/types'

type Row = { v: Voucher; left: string; status: string; used: string }
const columns: Column<Row>[] = [
  { key: 'code', label: 'โค้ด', fixed: true, className: 'font-medium tracking-wider', sort: (r) => r.v.code, csv: (r) => r.v.code, cell: (r) => r.v.code },
  { key: 'left', label: 'คงเหลือ', sort: (r) => r.v.left, csv: (r) => r.left, cell: (r) => r.left },
  { key: 'expires', label: 'หมดอายุ', className: 'whitespace-nowrap', sort: (r) => r.v.expiresAt, csv: (r) => thaiDateShort(r.v.expiresAt), cell: (r) => thaiDateShort(r.v.expiresAt) },
  { key: 'status', label: 'สถานะ', sort: (r) => r.status, csv: (r) => r.status, cell: (r) => r.status },
  { key: 'used', label: 'ใช้ในออเดอร์', sort: (r) => r.used, csv: (r) => r.used, cell: (r) => r.used || '—' },
]

/** โค้ดทั้งหมดของแคมเปญ + ออเดอร์ที่ใช้ + ดาวน์โหลดไปแจก */
export function CodesDialog({ campaign, onClose }: { campaign: VoucherCampaign; onClose: () => void }) {
  const { vouchers, orders } = useStore()
  const today = todayISO()
  const rows = vouchers
    .filter((v) => v.campaignId === campaign.id)
    .map((v): Row => ({
      v,
      left: v.kind === 'percent' ? (v.left ? `${v.total}%` : '—') : valueText(v.kind, v.left),
      status: v.left <= 0 ? 'ใช้แล้ว' : v.expiresAt < today ? 'หมดอายุ' : v.startsAt > today ? 'ยังไม่เริ่ม' : 'ใช้ได้',
      used: orders.filter((o) => o.discount?.voucherId === v.id || o.redemptions?.some((r) => r.voucherId === v.id)).map((o) => o.orderNo).join(', '),
    }))
  const table = useDataTable(columns, rows, { storageKey: 'thaispine.voucher-codes.hidden', sortKey: 'code' })

  return (
    <Modal title={`โค้ด — ${campaign.name}`} onClose={onClose} wide>
      <div className="space-y-3 px-5 py-4">
        {!rows.length ? (
          <p className="text-ink/70">ยังไม่มีโค้ด — โค้ดของวอเชอร์ขายจะออกตอนขาย</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-ink/70">{rows.length} โค้ด · ใช้ได้ {rows.filter((r) => r.status === 'ใช้ได้').length}</p>
              <Button variant="outline" onClick={() => downloadCsv(`voucher-${campaign.prefix}.csv`, table)}><Download /> ดาวน์โหลดข้อมูล</Button>
            </div>
            <div className="max-h-[55dvh] overflow-auto">
              <DataTable table={table} rowKey={(r) => r.v.id} />
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
