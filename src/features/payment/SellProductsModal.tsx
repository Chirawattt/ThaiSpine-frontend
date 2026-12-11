import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Modal } from '../../components/Modal'
import { baht } from '../../lib/format'
import { useStore } from '../../mock/store'

/** เลือกสินค้า + จำนวน (ไม่เกินสต็อก) แล้วไปหน้าชำระเงิน — ยังไม่ตัดสต็อกจนกว่าจะรับเงิน */
export function SellProductsModal({ onNext, onClose }: { onNext: (lines: { productId: string; qty: number }[]) => void; onClose: () => void }) {
  const { products, productGroups } = useStore()
  const [qty, setQty] = useState<Record<string, number>>({})
  const lines = Object.entries(qty).filter(([, n]) => n > 0).map(([productId, n]) => ({ productId, qty: n }))
  const total = lines.reduce((s, l) => s + l.qty * products.find((p) => p.id === l.productId)!.price, 0)
  const set = (id: string, n: number) => setQty((q) => ({ ...q, [id]: n }))

  return (
    <Modal title="ขายสินค้า" onClose={onClose}>
      <div className="max-h-[60dvh] space-y-4 overflow-y-auto px-5 py-4">
        {productGroups.map((g) => {
          const items = products.filter((p) => p.groupId === g.id && p.active)
          if (!items.length) return null
          return (
            <section key={g.id}>
              <h3 className="mb-1.5 text-sm font-medium text-ink/60">{g.name}</h3>
              <ul className="divide-y divide-wood-100 rounded-xl border border-wood-100">
                {items.map((p) => {
                  const n = qty[p.id] ?? 0
                  return (
                    <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="text-xs text-ink/55">฿{baht(p.price)} · {p.stock > 0 ? `เหลือ ${p.stock}` : 'หมด'}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="icon" aria-label={`ลด ${p.name}`} disabled={n === 0} onClick={() => set(p.id, n - 1)}><Minus /></Button>
                        <span className="w-6 text-center tabular-nums" aria-live="polite">{n}</span>
                        <Button variant="outline" size="icon" aria-label={`เพิ่ม ${p.name}`} disabled={n >= p.stock} onClick={() => set(p.id, n + 1)}><Plus /></Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
      <footer className="flex items-center justify-between gap-2 border-t border-wood-100 px-5 py-3.5">
        <div className="text-lg font-semibold">฿{baht(total)}</div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button disabled={!lines.length} onClick={() => onNext(lines)}>ชำระเงิน</Button>
        </div>
      </footer>
    </Modal>
  )
}
