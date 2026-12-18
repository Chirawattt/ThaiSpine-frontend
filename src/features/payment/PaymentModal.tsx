import { Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Modal } from '../../components/Modal'
import { baht, orderTotal, paidAmount, toSatang, todayISO } from '../../lib/format'
import { promoAmount, promoLabel, promoLive } from '../../lib/promotion'
import { findVoucher, hoursText, isVoucher, percentOff, redeem, targets, walletLive, type RedeemPick, type Wallet } from '../../lib/package'
import { methodLabel } from '../../lib/labels'
import { useStore } from '../../mock/store'
import type { Order, PayMethod } from '../../types'

const methods = Object.keys(methodLabel) as PayMethod[]
const subLabel = { card: 'ประเภทบัตร', transfer: 'บัญชีที่รับโอน', ewallet: 'E-Wallet' } as const
const leftText = (p: Wallet) => (p.kind === 'cash' ? `฿${baht(p.left)}` : p.kind === 'hours' ? hoursText(p.left) : `${p.left} ครั้ง`)

/** จ่ายออเดอร์ที่มีอยู่ (orderId) หรือขายใหม่ (sale = สินค้า, packageSale = แพ็กเกจ, voucherSale = วอเชอร์) — ออเดอร์ขายสร้างตอนกดยืนยันรับเงินเท่านั้น ปิดหน้าต่างก่อนจ่ายแล้วไม่เกิดอะไร */
export function PaymentModal({ orderId, sale, packageSale, voucherSale, onSold, onClose }: { orderId?: string; sale?: { productId: string; qty: number }[]; packageSale?: { planId: string; customerId: string }; voucherSale?: { campaignId: string }; onSold?: (codes: string[]) => void; onClose: () => void }) {
  const { orders, services, products, promotions, packagePlans, customerPackages, customers, vouchers, voucherCampaigns, payChannels, settings, pay, sellProducts, sellPackage, sellVoucher } = useStore()
  const blank: Order = { id: '', orderNo: '', date: '', channelId: 'walkin', status: 'completed', guests: [], payments: [], tip: 0 }
  const plan = packageSale && packagePlans.find((p) => p.id === packageSale.planId)!
  const campaign = voucherSale && voucherCampaigns.find((c) => c.id === voucherSale.campaignId)!
  const draft: Order | undefined = sale
    ? { ...blank, orderNo: 'ขายสินค้า', products: sale.map((l) => { const p = products.find((x) => x.id === l.productId)!; return { id: l.productId, productId: l.productId, name: p.name, qty: l.qty, price: p.price } }) }
    : plan && { ...blank, orderNo: 'ขายแพ็กเกจ', packageSale: { packageId: '', customerId: packageSale.customerId, customerName: customers.find((c) => c.id === packageSale.customerId)!.nickname, name: plan.name, price: plan.price } }
      || (campaign && { ...blank, orderNo: 'ขายวอเชอร์', voucherSale: { campaignId: campaign.id, name: campaign.name, price: campaign.price, codes: [] } })
  const order = draft ? { ...draft, date: todayISO() } : orders.find((o) => o.id === orderId)!
  const base = orderTotal(order)
  const paid = paidAmount(order)
  const date = order.date
  // ซื้อแพ็กเกจ/วอเชอร์ ใช้แพ็กเกจ โค้ด หรือส่วนลดไม่ได้
  const buying = !!(packageSale || voucherSale)

  const [picks, setPicks] = useState<RedeemPick[]>([])
  // โค้ดวอเชอร์ที่กรอกในบิลนี้
  const [codeIds, setCodeIds] = useState<string[]>([])
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const entered = vouchers.filter((v) => codeIds.includes(v.id))
  const wallets: Wallet[] = [...customerPackages, ...entered]
  const used = redeem(order, wallets, picks)
  const covered = used.reduce((s, r) => s + r.amount, 0)
  // แพ็กเกจของลูกค้าในออเดอร์ที่ยังใช้ได้
  const mine = customerPackages.filter((p) => walletLive(p, date) && targets(p, order).length > 0)

  // ส่วนลด (โปรโมชั่น หรือแพ็กเกจ %): ครั้งเดียวต่อออเดอร์, ไม่ใช้พร้อมตัดแพ็กเกจ, ลดต่ำกว่ายอดที่จ่ายแล้วไม่ได้, ไม่ลดราคาแพ็กเกจที่ขาย
  const [discountId, setDiscountId] = useState('')
  const discounts = order.discount || order.redemptions?.length || used.length || buying ? [] : [
    ...promotions.filter((p) => promoLive(p, date)).map((p) => ({ id: p.id, label: `${p.name} (${promoLabel(p)})`, amount: promoAmount(p, base) })),
    ...mine.filter((p) => p.kind === 'percent').map((p) => ({ id: p.id, label: `แพ็กเกจ ${p.name} (${p.total}% · เหลือ ${p.left} ครั้ง)`, amount: percentOff(p, order) })),
    ...entered.filter((v) => v.kind === 'percent').map((v) => ({ id: v.id, label: `วอเชอร์ ${v.code} (${v.total}%)`, amount: percentOff(v, order) })),
  ].filter((d) => d.amount > 0 && d.amount <= base - paid)
  const chosen = discounts.find((d) => d.id === discountId)
  const discount = chosen?.amount ?? 0
  const remaining = base - discount - paid - covered
  const balances = chosen ? [] : [...mine, ...entered].filter((p) => p.kind !== 'percent')

  const [tip, setTip] = useState('')
  const [rows, setRows] = useState<{ method: PayMethod; amount: string; channelId?: string }[]>([{ method: 'cash', amount: String(remaining / 100) }])
  const [received, setReceived] = useState('')

  const due = remaining + toSatang(tip)
  const sum = rows.reduce((s, r) => s + toSatang(r.amount), 0)
  const cash = rows.filter((r) => r.method === 'cash').reduce((s, r) => s + toSatang(r.amount), 0)
  const change = toSatang(received) - cash
  const subsOf = (m: PayMethod) => payChannels.filter((c) => c.active && c.method === m)
  // ร้านตั้งให้บังคับระบุยี่ห้อบัตร (และมียี่ห้อให้เลือกอยู่)
  const cardMissing = settings.requireCardType && rows.some((r) => r.method === 'card' && subsOf('card').length > 0 && !r.channelId)
  const ok = sum === due && (cash === 0 || received === '' || change >= 0) && !cardMissing

  const setRow = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((a) => a.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  // จ่ายช่องทางเดียว → ยอดตามส่วนลด/แพ็กเกจ/ทิปให้เลย
  const follow = (newDue: number) => { if (rows.length === 1) setRow(0, { amount: String(newDue / 100) }) }
  const sumOf = (next: RedeemPick[], list: Wallet[]) => redeem(order, list, next).reduce((s, r) => s + r.amount, 0)

  const addCode = () => {
    if (!code.trim()) return
    const v = findVoucher(code, vouchers, voucherCampaigns, order, date)
    if (typeof v === 'string') return setCodeError(v)
    if (codeIds.includes(v.id)) return setCodeError('ใส่โค้ดนี้แล้ว')
    if (v.kind === 'percent') {
      const amount = percentOff(v, order)
      if (order.discount || order.redemptions?.length || used.length || amount <= 0 || amount > base - paid) return setCodeError('โค้ดส่วนลดใช้พร้อมส่วนลดอื่นหรือการตัดแพ็กเกจ/วอเชอร์ไม่ได้')
      setDiscountId(v.id)
      follow(base - amount - paid + toSatang(tip))
    } else {
      // ยื่นโค้ดมาคือจะใช้จ่ายบิลนี้ → ตัดรายการที่ใช้ได้ให้เลย (แตะออกได้)
      const list = [...wallets, v]
      const next = redeem(order, list, [...picks, ...targets(v, order).map((t) => ({ walletId: v.id, itemId: t.id }))]).map((r) => ({ walletId: (r.packageId ?? r.voucherId)!, itemId: r.itemId }))
      setPicks(next)
      setDiscountId('')
      follow(base - paid - sumOf(next, list) + toSatang(tip))
    }
    setCodeIds((a) => [...a, v.id])
    setCode('')
    setCodeError('')
  }
  const removeCode = (id: string) => {
    const next = picks.filter((x) => x.walletId !== id)
    const percent = discountId === id
    setCodeIds((a) => a.filter((x) => x !== id))
    setPicks(next)
    if (percent) setDiscountId('')
    follow(base - (percent ? 0 : discount) - paid - sumOf(next, wallets) + toSatang(tip))
  }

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
            {order.voucherSale && (
              <li className="flex justify-between">
                <span>วอเชอร์ {order.voucherSale.name} ({campaign!.codesPerSale} โค้ด)</span>
                <span>฿{baht(order.voucherSale.price)}</span>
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
            {order.discount && <div className="flex justify-between text-leaf-600"><dt>{order.discount.packageId ? 'แพ็กเกจ' : order.discount.voucherId ? 'วอเชอร์' : 'โปรโมชั่น'} {order.discount.name}</dt><dd>−฿{baht(order.discount.amount)}</dd></div>}
            {!buying && (
              <div className="space-y-1 py-1">
                <dt><label htmlFor="pay-code" className="text-ink/70">โค้ดวอเชอร์</label></dt>
                <dd className="flex gap-2">
                  <Input id="pay-code" className="uppercase" autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); setCodeError('') }} onKeyDown={(e) => e.key === 'Enter' && addCode()} aria-invalid={!!codeError} />
                  <Button type="button" variant="outline" disabled={!code.trim()} onClick={addCode}>ใช้โค้ด</Button>
                </dd>
                {codeError && <dd role="alert" className="text-danger">{codeError}</dd>}
                {entered.map((v) => (
                  <dd key={v.id} className="flex items-center justify-between gap-2">
                    <span>{v.code} · {v.name}</span>
                    <Button type="button" variant="ghost" size="icon" className="text-ink/50 hover:text-danger" aria-label={`เอาโค้ด ${v.code} ออก`} onClick={() => removeCode(v.id)}><X /></Button>
                  </dd>
                ))}
              </div>
            )}
            {balances.length > 0 && (
              <div className="space-y-2 py-1">
                <dt className="text-ink/70">ใช้แพ็กเกจ / วอเชอร์ — แตะรายการที่จะตัด</dt>
                {balances.map((p) => {
                  const label = isVoucher(p) ? p.code : p.name
                  return (
                    <dd key={p.id}>
                      <p className="mb-1 font-medium">{label} <span className="font-normal text-ink/60">· เหลือ {leftText(p)}</span></p>
                      <ToggleGroup type="multiple" variant="chip" className="flex-wrap" aria-label={`ตัด ${label}`} value={used.filter((r) => (r.packageId ?? r.voucherId) === p.id).map((r) => r.itemId)} onValueChange={(ids) => {
                        const next = [...picks.filter((x) => x.walletId !== p.id), ...ids.map((itemId) => ({ walletId: p.id, itemId }))]
                        setPicks(next)
                        follow(base - paid - sumOf(next, wallets) + toSatang(tip))
                      }}>
                        {targets(p, order).filter((t) => !order.redemptions?.some((r) => r.itemId === t.id)).map((t) => {
                          const on = used.some((r) => (r.packageId ?? r.voucherId) === p.id && r.itemId === t.id)
                          // กดเพิ่มไม่ได้: สิทธิ์ไม่พอ ยอดครบแล้ว หรือรายการนี้ใช้กระเป๋าอื่นอยู่
                          const off = !on && redeem(order, wallets, [...picks, { walletId: p.id, itemId: t.id }]).length === used.length
                          return <ToggleGroupItem key={t.id} value={t.id} disabled={off}>{t.item ? `${t.guest}: ${services.find((s) => s.id === t.item!.serviceId)!.name} ${t.item.duration} นาที` : `${t.product!.name} ×${t.product!.qty}`}</ToggleGroupItem>
                        })}
                      </ToggleGroup>
                    </dd>
                  )
                })}
              </div>
            )}
            {used.map((r) => <div key={r.id} className="flex justify-between text-leaf-600"><dt>ตัด{r.voucherId ? 'วอเชอร์' : 'แพ็กเกจ'} {r.name}</dt><dd>−฿{baht(r.amount)}</dd></div>)}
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
            <div className="flex justify-between"><dt>{order.guests.length ? 'ค่าบริการคงเหลือ' : order.packageSale ? 'ราคาแพ็กเกจ' : order.voucherSale ? 'ราคาวอเชอร์' : 'ยอดสินค้า'}</dt><dd>฿{baht(remaining)}</dd></div>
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
                <ToggleGroup type="single" variant="chip" spacing={1.5} className="flex-wrap" aria-label="ช่องทาง" value={r.method} onValueChange={(v) => v && setRow(i, { method: v as PayMethod, channelId: undefined })}>
                  {methods.map((m) => <ToggleGroupItem key={m} value={m}>{methodLabel[m]}</ToggleGroupItem>)}
                </ToggleGroup>
                {rows.length > 1 && (
                  <Button variant="ghost" size="icon" className="ml-auto text-ink/50 hover:text-danger" aria-label="ลบช่องทางนี้" onClick={() => setRows((a) => a.filter((_, j) => j !== i))}>
                    <Trash2 />
                  </Button>
                )}
              </div>
              {r.method !== 'cash' && subsOf(r.method).length > 0 && (
                <Field className="mt-2">
                  <FieldLabel htmlFor={`pay-sub-${i}`}>{subLabel[r.method as keyof typeof subLabel]}{r.method === 'card' && settings.requireCardType && <span className="text-danger"> *</span>}</FieldLabel>
                  <Select value={r.channelId ?? 'none'} onValueChange={(v) => setRow(i, { channelId: v === 'none' ? undefined : v })}>
                    <SelectTrigger id={`pay-sub-${i}`} className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">ไม่ระบุ</SelectItem>
                      {subsOf(r.method).map((c) => <SelectItem key={c.id} value={c.id}>{c.method === 'transfer' ? `${c.bank} ${c.accountNo}` : c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <Field className="mt-2">
                <FieldLabel htmlFor={`pay-amount-${i}`}>จำนวนเงิน (บาท)</FieldLabel>
                <Input id={`pay-amount-${i}`} className="h-11 text-lg md:text-lg" inputMode="decimal" value={r.amount} onChange={(e) => setRow(i, { amount: e.target.value })} />
              </Field>
            </div>
          ))}

          {cardMissing && <p role="alert" className="text-sm text-danger">เลือกประเภทบัตรก่อนยืนยันรับเงิน</p>}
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
            const payments = rows.map((r) => ({ method: r.method, channelId: r.channelId, amount: toSatang(r.amount) }))
            const use = { discountId: chosen?.id, picks: used.map((r) => ({ walletId: (r.packageId ?? r.voucherId)!, itemId: r.itemId })) }
            let err: string | null = null
            if (voucherSale) {
              const res = sellVoucher(voucherSale.campaignId, payments)
              if ('error' in res) err = res.error
              else onSold?.(res.codes)
            } else if (sale) err = sellProducts(sale, payments, use)
            else if (packageSale) err = sellPackage(packageSale.planId, packageSale.customerId, payments)
            else err = pay(order.id, payments, toSatang(tip), use)
            if (err) return void toast.error(err)
            if (draft) toast.success('บันทึกการขายแล้ว')
            onClose()
          }}
        >
          {due === 0 && covered > 0 ? 'ยืนยันตัดยอด' : `ยืนยันรับเงิน ฿${baht(due)}`}
        </Button>
      </footer>
    </Modal>
  )
}
