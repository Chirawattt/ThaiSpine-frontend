import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { baht } from '@/lib/format'
import { valueText } from '@/lib/package'
import { useStore } from '@/mock/store'

/** เลือกวอเชอร์ที่จะขาย แล้วไปหน้าชำระเงิน */
export function SellVoucherModal({ onPick, onClose }: { onPick: (campaignId: string) => void; onClose: () => void }) {
  const list = useStore().voucherCampaigns.filter((c) => c.active && c.purpose === 'sale')
  return (
    <Modal title="ขายวอเชอร์" onClose={onClose}>
      <div className="max-h-[60dvh] space-y-2 overflow-y-auto px-5 py-4">
        {!list.length && <p className="text-ink/70">ยังไม่มีวอเชอร์ที่เปิดขาย สร้างได้ที่ ตั้งค่า › แพ็กเกจ / วอเชอร์</p>}
        {list.map((c) => (
          <button key={c.id} type="button" className="flex w-full items-center justify-between gap-3 rounded-xl border border-wood-100 px-4 py-3 text-left hover:bg-wood-50" onClick={() => onPick(c.id)}>
            <span className="min-w-0">
              <span className="block font-medium">{c.name}</span>
              <span className="block text-sm text-ink/60">{valueText(c.kind, c.value)} × {c.codesPerSale} โค้ด · ใช้ได้ {c.validityDays} วัน</span>
            </span>
            <span className="shrink-0 text-lg font-semibold">฿{baht(c.price)}</span>
          </button>
        ))}
      </div>
    </Modal>
  )
}

/** โค้ดที่เพิ่งขาย — ให้พนักงานจด/คัดลอกส่งลูกค้า (ดูซ้ำได้ในใบสั่ง) */
export function SoldCodesModal({ codes, onClose }: { codes: string[]; onClose: () => void }) {
  return (
    <Modal title="โค้ดวอเชอร์" onClose={onClose}>
      <div className="space-y-3 px-5 py-4">
        <ul className="space-y-1 rounded-xl bg-wood-50 p-3 text-center text-xl font-semibold tracking-wider select-all">
          {codes.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => navigator.clipboard.writeText(codes.join('\n')).then(() => toast.success('คัดลอกแล้ว'), () => toast.error('คัดลอกไม่ได้ ให้จดโค้ดแทน'))}><Copy /> คัดลอก</Button>
          <Button onClick={onClose}>เสร็จ</Button>
        </div>
      </div>
    </Modal>
  )
}
