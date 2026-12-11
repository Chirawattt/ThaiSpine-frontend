import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Modal } from '../../components/Modal'
import { baht, orderTotal, paidAmount, toSatang, todayISO } from '../../lib/format'
import { promoAmount, promoLabel, promoLive } from '../../lib/promotion'
import { methodLabel } from '../../lib/labels'
import { useStore } from '../../mock/store'
import type { Order, PayMethod } from '../../types'

const methods = Object.keys(methodLabel) as PayMethod[]

/** จ่ายออเดอร์ที่มีอยู่ (orderId) หรือขายสินค้าใหม่ (sale) — ขายสินค้าสร้างออเดอร์ตอนกดยืนยันรับเงินเท่านั้น ปิดหน้าต่างก่อนจ่ายแล้วไม่ตัดสต็อก */
export function PaymentModal({ orderId, sale, onClose }: { orderId?: string; sale?: { productId: string; qty: number }[]; onClose: () => void }) {
  const { orders, services, products, promotions, pay, sellProducts } = useStore()
  const draft: Order | undefined = sale && {
    id: '', orderNo: 'ขายสินค้า', date: '', channelId: 'walkin', status: 'completed', guests: [], payments: [], tip: 0,
    products: sale.map((l) => { const p = products.find((x) => x.id === l.productId)!; return { id: l.productId, productId: l.productId, name: p.name, qty: l.qty, price: p.price } }),
  }
  const order = draft ?? orders.find((o) => o.id === orderId)!
  // โปรโมชั่น: ใช้ได้ครั้งเดียวต่อออเดอร์ (ถ้าเคยลดแล้วแสดงเป็นบรรทัดคงที่) และห้ามลดจนต่ำกว่ายอดที่จ่ายไปแล้ว
  const base = orderTotal(order)
  const paid = paidAmount(order)
  const date = order.date || todayISO()
  const [promoId, setPromoId] = useState('')
  const avail = order.discount ? [] : promotions.filter((p) => promoLive(p, date) && promoAmount(p, base) <= base - paid)
  const promo = avail.find((p) => p.id === promoId)
  const discount = promo ? promoAmount(promo, base) : 0
  const remaining = base - discount - paid

  const [tip, setTip] = useState('')
  const [rows, setRows] = useState<{ method: PayMethod; amount: string }[]>([{ method: 'cash', amount: String(remaining / 100) }])
  const [received, setReceived] = useState('')

  const due = remaining + toSatang(tip)
  const sum = rows.reduce((s, r) => s + toSatang(r.amount), 0)
  const cash = rows.filter((r) => r.method === 'cash').reduce((s, r) => s + toSatang(r.amount), 0)
  const change = toSatang(received) - cash
  const ok = sum === due && (cash === 0 || received === '' || change >= 0)

  const setRow = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((a) => a.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  return (
    <Modal title={sale ? 'ชำระเงิน — ขายสินค้า' : `ชำระเงิน ${order.orderNo}`} onClose={onClose} wide>
      <div className="grid gap-6 px-5 py-4 md:grid-cols-[1fr_1.2fr]">
        <section>
          <h3 className="mb-2 text-sm font-medium text-ink/60">รายการ</h3>
          <ul className="space-y-1.5 text-sm">
            {order.guests.flatMap((g) =>
              g.items.map((i) => (
                <li key={i.id}>
                  <div className="flex justify-between">
                    <span>{g.name}: {services.find((s) => s.id === i.serviceId)!.name} {i.duration} นาที</span>
                    <span>฿{baht(i.price)}</span>
                  </div>
                  {i.addons?.map((a) => (
                    <div key={a.id} className="flex justify-between pl-4 text-ink/70"><span>+ {a.name}</span><span>฿{baht(a.price)}</span></div>
                  ))}
                </li>
              )),
            )}
            {order.products?.map((l) => (
              <li key={l.id} className="flex justify-between">
                <span>{l.name} ×{l.qty}</span>
                <span>฿{baht(l.qty * l.price)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-wood-100 pt-3 text-sm">
            {paidAmount(order) > 0 && (
              <div className="flex justify-between text-ink/60"><dt>ชำระไปแล้ว</dt><dd>฿{baht(paidAmount(order))}</dd></div>
            )}
            {order.discount && <div className="flex justify-between text-leaf-600"><dt>โปรโมชั่น {order.discount.name}</dt><dd>−฿{baht(order.discount.amount)}</dd></div>}
            {avail.length > 0 && (
              <div className="space-y-1.5 py-1">
                <dt className="text-ink/70">โปรโมชั่น</dt>
                <dd>
                  <ToggleGroup type="single" variant="chip" className="flex-wrap" aria-label="โปรโมชั่น" value={promoId} onValueChange={(v) => {
                    setPromoId(v)
                    const p = avail.find((x) => x.id === v)
                    // จ่ายช่องทางเดียว → ยอดตามส่วนลดให้เลย
                    if (rows.length === 1) setRow(0, { amount: String((base - (p ? promoAmount(p, base) : 0) - paid + toSatang(tip)) / 100) })
                  }}>
                    {avail.map((p) => <ToggleGroupItem key={p.id} value={p.id}>{p.name} ({promoLabel(p)})</ToggleGroupItem>)}
                  </ToggleGroup>
                </dd>
              </div>
            )}
            {discount > 0 && <div className="flex justify-between text-leaf-600"><dt>ส่วนลด</dt><dd>−฿{baht(discount)}</dd></div>}
            <div className="flex justify-between"><dt>{order.guests.length ? 'ค่าบริการคงเหลือ' : 'ยอดสินค้า'}</dt><dd>฿{baht(remaining)}</dd></div>
            {order.guests.length > 0 && <div className="flex items-center justify-between gap-3">
              <dt>ทิป</dt>
              <dd><Input className="w-28 text-right" aria-label="ทิป (บาท)" inputMode="decimal" placeholder="0" value={tip} onChange={(e) => {
                  setTip(e.target.value)
                  // จ่ายช่องทางเดียว → ยอดตามทิปให้เลย
                  if (rows.length === 1) setRow(0, { amount: String((remaining + toSatang(e.target.value)) / 100) })
                }} /></dd>
            </div>}
            <div className="flex justify-between pt-1 text-lg font-semibold"><dt>ต้องชำระ</dt><dd>฿{baht(due)}</dd></div>
          </dl>
          {toSatang(tip) > 0 && <p className="mt-2 text-xs text-ink/60">ทิปจะจ่ายให้หมอจากลิ้นชักทันที</p>}
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-medium text-ink/60">ช่องทางชำระ</h3>
          {rows.map((r, i) => (
            <div key={i} className="rounded-xl border border-wood-100 p-3">
              <div className="flex items-start gap-1.5">
                <ToggleGroup type="single" variant="chip" spacing={1.5} className="flex-wrap" aria-label="ช่องทาง" value={r.method} onValueChange={(v) => v && setRow(i, { method: v as PayMethod })}>
                  {methods.map((m) => <ToggleGroupItem key={m} value={m}>{methodLabel[m]}</ToggleGroupItem>)}
                </ToggleGroup>
                {rows.length > 1 && (
                  <Button variant="ghost" size="icon" className="ml-auto text-ink/50 hover:text-danger" aria-label="ลบช่องทางนี้" onClick={() => setRows((a) => a.filter((_, j) => j !== i))}>
                    <Trash2 />
                  </Button>
                )}
              </div>
              <Field className="mt-2">
                <FieldLabel htmlFor={`pay-amount-${i}`}>จำนวนเงิน (บาท)</FieldLabel>
                <Input id={`pay-amount-${i}`} className="h-11 text-lg md:text-lg" inputMode="decimal" value={r.amount} onChange={(e) => setRow(i, { amount: e.target.value })} />
              </Field>
            </div>
          ))}

          {sum !== due && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-danger">{sum < due ? `ยังขาด ฿${baht(due - sum)}` : `เกิน ฿${baht(sum - due)}`}</span>
              {sum < due && (
                <Button variant="outline" onClick={() => setRows((a) => [...a, { method: 'transfer', amount: String((due - sum) / 100) }])}>
                  <Plus /> แบ่งจ่ายอีกช่องทาง
                </Button>
              )}
            </div>
          )}

          {cash > 0 && (
            <div className="rounded-xl bg-wood-50 p-3">
              <Field>
                <FieldLabel htmlFor="pay-received">รับเงินสดมา</FieldLabel>
                <Input id="pay-received" className="h-11 text-lg md:text-lg" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} />
              </Field>
              <div className="mt-2 flex gap-1.5">
                {[cash, 50000, 100000].map((v, i) => (
                  <Button key={i} variant="outline" className="rounded-full font-normal" onClick={() => setReceived(String(v / 100))}>
                    {i === 0 ? 'พอดี' : `฿${baht(v)}`}
                  </Button>
                ))}
              </div>
              {received !== '' && (
                <p className={`mt-2 text-lg font-semibold ${change >= 0 ? 'text-leaf-600' : 'text-danger'}`}>
                  {change >= 0 ? `เงินทอน ฿${baht(change)}` : `ขาดอีก ฿${baht(-change)}`}
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
        <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
        <Button
          disabled={!ok}
          onClick={() => {
            const payments = rows.map((r) => ({ method: r.method, amount: toSatang(r.amount) }))
            const err = sale ? sellProducts(sale, payments, promo?.id) : (pay(order.id, payments, toSatang(tip), promo?.id), null)
            if (err) return void toast.error(err)
            if (sale) toast.success('บันทึกการขายแล้ว')
            onClose()
          }}
        >
          ยืนยันรับเงิน ฿{baht(due)}
        </Button>
      </footer>
    </Modal>
  )
}
