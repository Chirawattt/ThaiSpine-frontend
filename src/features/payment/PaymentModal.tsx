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
import { hoursText, ownItems, packageLive, percentOff, redeem, type RedeemPick } from '../../lib/package'
import { methodLabel } from '../../lib/labels'
import { useStore } from '../../mock/store'
import type { CustomerPackage, Order, PayMethod } from '../../types'

const methods = Object.keys(methodLabel) as PayMethod[]
const leftText = (p: CustomerPackage) => (p.kind === 'cash' ? `฿${baht(p.left)}` : p.kind === 'hours' ? hoursText(p.left) : `${p.left} ครั้ง`)

/** จ่ายออเดอร์ที่มีอยู่ (orderId) หรือขายใหม่ (sale = สินค้า, packageSale = แพ็กเกจ) — ออเดอร์ขายสร้างตอนกดยืนยันรับเงินเท่านั้น ปิดหน้าต่างก่อนจ่ายแล้วไม่เกิดอะไร */
export function PaymentModal({ orderId, sale, packageSale, onClose }: { orderId?: string; sale?: { productId: string; qty: number }[]; packageSale?: { planId: string; customerId: string }; onClose: () => void }) {
  const { orders, services, products, promotions, packagePlans, customerPackages, customers, pay, sellProducts, sellPackage } = useStore()
  const blank: Order = { id: '', orderNo: '', date: '', channelId: 'walkin', status: 'completed', guests: [], payments: [], tip: 0 }
  const plan = packageSale && packagePlans.find((p) => p.id === packageSale.planId)!
  const draft: Order | undefined = sale
    ? { ...blank, orderNo: 'ขายสินค้า', products: sale.map((l) => { const p = products.find((x) => x.id === l.productId)!; return { id: l.productId, productId: l.productId, name: p.name, qty: l.qty, price: p.price } }) }
    : plan && { ...blank, orderNo: 'ขายแพ็กเกจ', packageSale: { packageId: '', customerId: packageSale.customerId, customerName: customers.find((c) => c.id === packageSale.customerId)!.nickname, name: plan.name, price: plan.price } }
  const order = draft ?? orders.find((o) => o.id === orderId)!
  const base = orderTotal(order)
  const paid = paidAmount(order)
  const date = order.date || todayISO()

  const [picks, setPicks] = useState<RedeemPick[]>([])
  const used = redeem(order, customerPackages, picks)
  const covered = used.reduce((s, r) => s + r.amount, 0)
  // แพ็กเกจของลูกค้าในออเดอร์ที่ยังใช้ได้
  const mine = customerPackages.filter((p) => packageLive(p, date) && ownItems(p, order).length > 0)

  // ส่วนลด (โปรโมชั่น หรือแพ็กเกจ %): ครั้งเดียวต่อออเดอร์, ไม่ใช้พร้อมตัดแพ็กเกจ, ลดต่ำกว่ายอดที่จ่ายแล้วไม่ได้, ไม่ลดราคาแพ็กเกจที่ขาย
  const [discountId, setDiscountId] = useState('')
  const discounts = order.discount || order.redemptions?.length || used.length || packageSale ? [] : [
    ...promotions.filter((p) => promoLive(p, date)).map((p) => ({ id: p.id, label: `${p.name} (${promoLabel(p)})`, amount: promoAmount(p, base) })),
    ...mine.filter((p) => p.kind === 'percent').map((p) => ({ id: p.id, label: `แพ็กเกจ ${p.name} (${p.total}% · เหลือ ${p.left} ครั้ง)`, amount: percentOff(p, order) })),
  ].filter((d) => d.amount > 0 && d.amount <= base - paid)
  const chosen = discounts.find((d) => d.id === discountId)
  const discount = chosen?.amount ?? 0
  const remaining = base - discount - paid - covered
  const balances = chosen ? [] : mine.filter((p) => p.kind !== 'percent')

  const [tip, setTip] = useState('')
  const [rows, setRows] = useState<{ method: PayMethod; amount: string }[]>([{ method: 'cash', amount: String(remaining / 100) }])
  const [received, setReceived] = useState('')

  const due = remaining + toSatang(tip)
  const sum = rows.reduce((s, r) => s + toSatang(r.amount), 0)
  const cash = rows.filter((r) => r.method === 'cash').reduce((s, r) => s + toSatang(r.amount), 0)
  const change = toSatang(received) - cash
  const ok = sum === due && (cash === 0 || received === '' || change >= 0)

  const setRow = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((a) => a.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  // จ่ายช่องทางเดียว → ยอดตามส่วนลด/แพ็กเกจ/ทิปให้เลย
  const follow = (newDue: number) => { if (rows.length === 1) setRow(0, { amount: String(newDue / 100) }) }

  return (
    <Modal title={draft ? `ชำระเงิน — ${order.orderNo}` : `ชำระเงิน ${order.orderNo}`} onClose={onClose} wide>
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
            {order.packageSale && (
              <li className="flex justify-between">
                <span>แพ็กเกจ {order.packageSale.name} — {order.packageSale.customerName}</span>
                <span>฿{baht(order.packageSale.price)}</span>
              </li>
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
            {order.discount && <div className="flex justify-between text-leaf-600"><dt>{order.discount.packageId ? 'แพ็กเกจ' : 'โปรโมชั่น'} {order.discount.name}</dt><dd>−฿{baht(order.discount.amount)}</dd></div>}
            {balances.length > 0 && (
              <div className="space-y-2 py-1">
                <dt className="text-ink/70">ใช้แพ็กเกจของลูกค้า — แตะรายการที่จะตัด</dt>
                {balances.map((p) => (
                  <dd key={p.id}>
                    <p className="mb-1 font-medium">{p.name} <span className="font-normal text-ink/60">· เหลือ {leftText(p)}</span></p>
                    <ToggleGroup type="multiple" variant="chip" className="flex-wrap" aria-label={`ตัด ${p.name}`} value={used.filter((r) => r.packageId === p.id).map((r) => r.itemId)} onValueChange={(ids) => {
                      const next = [...picks.filter((x) => x.packageId !== p.id), ...ids.map((itemId) => ({ packageId: p.id, itemId }))]
                      setPicks(next)
                      follow(base - paid - redeem(order, customerPackages, next).reduce((s, r) => s + r.amount, 0) + toSatang(tip))
                    }}>
                      {ownItems(p, order).filter(({ item }) => !order.redemptions?.some((r) => r.itemId === item.id)).map(({ guest, item }) => {
                        const on = used.some((r) => r.packageId === p.id && r.itemId === item.id)
                        // กดเพิ่มไม่ได้: สิทธิ์ไม่พอ ยอดครบแล้ว หรือรายการนี้ใช้แพ็กเกจอื่นอยู่
                        const off = !on && redeem(order, customerPackages, [...picks, { packageId: p.id, itemId: item.id }]).length === used.length
                        return <ToggleGroupItem key={item.id} value={item.id} disabled={off}>{guest}: {services.find((s) => s.id === item.serviceId)!.name} {item.duration} นาที</ToggleGroupItem>
                      })}
                    </ToggleGroup>
                  </dd>
                ))}
              </div>
            )}
            {used.map((r) => <div key={r.id} className="flex justify-between text-leaf-600"><dt>ตัดแพ็กเกจ {r.name}</dt><dd>−฿{baht(r.amount)}</dd></div>)}
            {discounts.length > 0 && (
              <div className="space-y-1.5 py-1">
                <dt className="text-ink/70">ส่วนลด</dt>
                <dd>
                  <ToggleGroup type="single" variant="chip" className="flex-wrap" aria-label="ส่วนลด" value={discountId} onValueChange={(v) => {
                    setDiscountId(v)
                    follow(base - (discounts.find((x) => x.id === v)?.amount ?? 0) - paid + toSatang(tip))
                  }}>
                    {discounts.map((d) => <ToggleGroupItem key={d.id} value={d.id}>{d.label}</ToggleGroupItem>)}
                  </ToggleGroup>
                </dd>
              </div>
            )}
            {discount > 0 && <div className="flex justify-between text-leaf-600"><dt>ส่วนลด</dt><dd>−฿{baht(discount)}</dd></div>}
            <div className="flex justify-between"><dt>{order.guests.length ? 'ค่าบริการคงเหลือ' : order.packageSale ? 'ราคาแพ็กเกจ' : 'ยอดสินค้า'}</dt><dd>฿{baht(remaining)}</dd></div>
            {order.guests.length > 0 && <div className="flex items-center justify-between gap-3">
              <dt>ทิป</dt>
              <dd><Input className="w-28 text-right" aria-label="ทิป (บาท)" inputMode="decimal" placeholder="0" value={tip} onChange={(e) => {
                  setTip(e.target.value)
                  follow(remaining + toSatang(e.target.value))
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
            const err = sale
              ? sellProducts(sale, payments, chosen?.id)
              : packageSale
                ? sellPackage(packageSale.planId, packageSale.customerId, payments)
                : pay(order.id, payments, toSatang(tip), { discountId: chosen?.id, picks: used.map((r) => ({ packageId: r.packageId, itemId: r.itemId })) })
            if (err) return void toast.error(err)
            if (draft) toast.success('บันทึกการขายแล้ว')
            onClose()
          }}
        >
          {due === 0 && covered > 0 ? 'ยืนยันตัดแพ็กเกจ' : `ยืนยันรับเงิน ฿${baht(due)}`}
        </Button>
      </footer>
    </Modal>
  )
}
