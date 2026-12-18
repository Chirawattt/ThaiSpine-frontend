import { ArrowLeft, Minus, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { baht, thaiDate, todayISO } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { Order, Product } from '@/types'
import { SearchBox } from '../booking/Pickers'
import { card, Checkout } from '../payment/Checkout'
import { ReceiptModal } from '../payment/ReceiptModal'
import { useBill } from '../payment/useBill'
import { BuyerFields } from './BuyerFields'
import { LeaveDialog } from './LeaveDialog'
import { PickShell } from './PickShell'
import { useBuyer } from './useBuyer'
import { useSaleSteps } from './useSaleSteps'

const ALL = 'all'
type Line = { p: Product; qty: number }

/** /sale — ขายสินค้า: เลือกสินค้า แล้วชำระเงิน (?step=pay) · ออเดอร์สร้างและตัดสต็อกตอนยืนยันรับเงินเท่านั้น */
export function SalePage() {
  const { products, productGroups, orders } = useStore()
  const navigate = useNavigate()
  const buyerForm = useBuyer()
  const [cart, setCart] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')
  const [q, setQ] = useState('')
  const [group, setGroup] = useState(ALL)

  const lines: Line[] = Object.entries(cart).map(([id, qty]) => ({ p: products.find((p) => p.id === id)!, qty }))
  const total = lines.reduce((s, l) => s + l.qty * l.p.price, 0)
  const { linked } = buyerForm
  const name = buyerForm.name.trim()
  const phone = buyerForm.phone.trim()
  const buyer = linked ? { customerId: linked.id, name: name || linked.nickname } : name ? { name } : undefined
  const { paying, toPay, blocker, markSaved } = useSaleSteps(lines.length > 0, lines.length > 0 || !!note.trim() || !!name || !!phone)

  const qtyOf = (id: string) => cart[id] ?? 0
  const setQty = (id: string, qty: number) => setCart((c) => ({ ...c, [id]: qty }))
  const remove = (id: string) => setCart((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== id)))
  const add = (p: Product) => {
    if (qtyOf(p.id) >= p.stock) return void toast.error(`${p.name} เหลือ ${p.stock} ชิ้น`)
    setQty(p.id, qtyOf(p.id) + 1)
  }
  // สแกนบาร์โค้ด (หรือพิมพ์แล้วกด Enter) → เพิ่มลงตะกร้าเลย
  const scan = () => {
    const p = products.find((x) => x.active && !!x.barcode && x.barcode === q.trim())
    if (!p) return
    add(p)
    setQ('')
  }
  const query = q.trim().toLowerCase()
  const shown = products.filter((p) => p.active && (group === ALL || p.groupId === group) && `${p.name} ${p.barcode}`.toLowerCase().includes(query))

  // ขายเสร็จ → แสดงใบเสร็จก่อน ปิดแล้วค่อยกลับตารางคิว
  const [soldId, setSoldId] = useState<string>()
  const sold = orders.find((o) => o.id === soldId)
  const done = (orderId: string) => {
    markSaved()
    setSoldId(orderId)
  }
  const overlays = (
    <>
      <LeaveDialog blocker={blocker} />
      {sold && <ReceiptModal order={sold} onClose={() => navigate('/', { replace: true })} />}
    </>
  )
  if (paying)
    return (
      <>
        <SalePay lines={lines} buyer={buyer} phone={phone || linked?.phone} note={note.trim() || undefined} back={() => navigate(-1)} done={done} />
        {overlays}
      </>
    )

  return (
    <>
      <PickShell
        title="ขายสินค้า"
        pickerLabel="สินค้า"
        total={total}
        ready={lines.length > 0}
        onPay={toPay}
        picker={
          <>
            <div className="flex gap-2">
              <SearchBox value={q} onChange={setQ} onEnter={scan} label="ค้นหาหรือสแกน" />
              <Select value={group} onValueChange={setGroup}>
                <SelectTrigger className="w-28" aria-label="กลุ่มสินค้า"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>ทุกกลุ่ม</SelectItem>
                  {productGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {!shown.length && <p className="py-6 text-center text-sm text-ink/60">ไม่พบสินค้า</p>}
            {productGroups.map((g) => {
              const inGroup = shown.filter((p) => p.groupId === g.id)
              if (!inGroup.length) return null
              return (
                <section key={g.id} className="space-y-1.5">
                  <h2 className="text-sm font-medium text-ink/60">{g.name}</h2>
                  <div className="grid grid-cols-2 gap-2">
                    {inGroup.map((p) => (
                      <button key={p.id} type="button" disabled={qtyOf(p.id) >= p.stock} onClick={() => add(p)} aria-label={`เพิ่ม ${p.name} ${baht(p.price)} บาท`} className={`relative min-h-20 rounded-xl border bg-white px-3 py-2 text-left transition-colors outline-none hover:border-wood-600 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 ${qtyOf(p.id) ? 'border-primary' : 'border-wood-200'}`}>
                        <span className="block pr-6 font-medium break-words">{p.name}</span>
                        <span className="block text-sm">฿{baht(p.price)}</span>
                        <span className="block text-xs text-ink/60">{p.stock > 0 ? `เหลือ ${p.stock}` : 'หมด'}</span>
                        {qtyOf(p.id) > 0 && <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{qtyOf(p.id)}</span>}
                      </button>
                    ))}
                  </div>
                </section>
              )
            })}
          </>
        }
      >
        <BuyerFields buyer={buyerForm} title="ผู้ซื้อ" note={note} onNote={setNote} />

        <section className={card} aria-label="รายการสินค้า">
          {!lines.length ? (
            <p className="py-4 text-center text-sm text-ink/60">ยังไม่มีสินค้า — เลือกจากรายการสินค้าหรือสแกนบาร์โค้ด</p>
          ) : (
            <ul className="divide-y divide-wood-100">
              {lines.map(({ p, qty }) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                  <div className="min-w-24 flex-1">
                    <p className="font-medium">{p.name}</p>
                    <p className="text-sm text-ink/60">ชิ้นละ ฿{baht(p.price)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button variant="outline" size="icon" aria-label={`ลด ${p.name}`} disabled={qty <= 1} onClick={() => setQty(p.id, qty - 1)}><Minus /></Button>
                    <span className="w-8 text-center tabular-nums" aria-live="polite">{qty}</span>
                    <Button variant="outline" size="icon" aria-label={`เพิ่ม ${p.name} อีกชิ้น`} disabled={qty >= p.stock} onClick={() => add(p)}><Plus /></Button>
                  </div>
                  <span className="ml-auto w-20 text-right font-medium tabular-nums">฿{baht(qty * p.price)}</span>
                  <Button variant="ghost" size="icon" className="text-ink/50 hover:text-danger" aria-label={`ลบ ${p.name}`} onClick={() => remove(p.id)}><Trash2 /></Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </PickShell>
      {overlays}
    </>
  )
}

function SalePay({ lines, buyer, phone, note, back, done }: { lines: Line[]; buyer: Order['buyer']; phone?: string; note?: string; back: () => void; done: (orderId: string) => void }) {
  const { sellProducts, withShift } = useStore()
  const picked = lines.map(({ p, qty }) => ({ productId: p.id, qty }))
  const order: Order = { id: '', orderNo: '', date: todayISO(), channelId: 'walkin', status: 'completed', guests: [], payments: [], tip: 0, products: lines.map(({ p, qty }) => ({ id: p.id, productId: p.id, name: p.name, qty, price: p.price })) }
  const bill = useBill(order)
  const [payNote, setPayNote] = useState('')
  const [sent, setSent] = useState(false)

  const submit = () =>
    withShift(() => {
      const res = sellProducts(picked, bill.payments(), bill.use(), { buyer, phone, note, payNote: payNote.trim() || undefined })
      if ('error' in res) return void toast.error(res.error)
      setSent(true)
      toast.success('บันทึกการขายแล้ว')
      done(res.orderId)
    })

  return (
    <Checkout
      bill={bill}
      note={payNote}
      onNote={setPayNote}
      sent={sent}
      onConfirm={submit}
      header={
        <>
          <Button variant="outline" onClick={back}><ArrowLeft /> แก้ไขสินค้า</Button>
          <h1 className="text-xl font-bold">ชำระเงินค่าสินค้า</h1>
          <p className="text-sm text-ink/60">{thaiDate(order.date)}</p>
        </>
      }
    >
      <section className={card} aria-label="รายการสินค้า">
        <p className="mb-2 text-sm text-ink/70">{buyer ? `ผู้ซื้อ ${buyer.name}` : 'ลูกค้าไม่ระบุชื่อ'}{phone && ` · โทร ${phone}`}</p>
        {note && <p className="mb-2 rounded-lg bg-honey-100 px-3 py-2 text-sm">{note}</p>}
        <ul className="divide-y divide-wood-100">
          {lines.map(({ p, qty }) => (
            <li key={p.id} className="flex justify-between gap-3 py-2 last:pb-0">
              <span>{p.name} <span className="text-sm text-ink/60">{qty} × ฿{baht(p.price)}</span></span>
              <span className="font-medium tabular-nums">฿{baht(qty * p.price)}</span>
            </li>
          ))}
        </ul>
      </section>
    </Checkout>
  )
}
