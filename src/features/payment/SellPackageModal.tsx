import { Modal } from '@/components/Modal'
import { baht } from '@/lib/format'
import { kindLabel, valueText } from '@/lib/package'
import { useStore } from '@/mock/store'

/** เลือกแผนแพ็กเกจที่จะขายให้ลูกค้า แล้วไปหน้าชำระเงิน */
export function SellPackageModal({ customerName, onPick, onClose }: { customerName: string; onPick: (planId: string) => void; onClose: () => void }) {
  const plans = useStore().packagePlans.filter((p) => p.active)
  return (
    <Modal title={`ขายแพ็กเกจให้ ${customerName}`} onClose={onClose}>
      <div className="max-h-[60dvh] space-y-2 overflow-y-auto px-5 py-4">
        {!plans.length && <p className="text-ink/70">ยังไม่มีแพ็กเกจที่เปิดขาย สร้างได้ที่ ตั้งค่า › แพ็กเกจ / วอเชอร์</p>}
        {plans.map((p) => (
          <button key={p.id} type="button" className="flex w-full items-center justify-between gap-3 rounded-xl border border-wood-100 px-4 py-3 text-left hover:bg-wood-50" onClick={() => onPick(p.id)}>
            <span className="min-w-0">
              <span className="block font-medium">{p.name}</span>
              <span className="block text-sm text-ink/60">{kindLabel[p.kind]} · {valueText(p.kind, p.value, p.uses)} · ใช้ได้ {p.validityDays} วัน</span>
            </span>
            <span className="shrink-0 text-lg font-semibold">฿{baht(p.price)}</span>
          </button>
        ))}
      </div>
    </Modal>
  )
}
