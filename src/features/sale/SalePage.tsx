import { ArrowLeft, Minus, Plus, Trash2, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useBlocker, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { linkedCustomer } from '@/lib/customer'
import { baht, thaiDate, todayISO } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { Order, Product } from '@/types'
import { SearchBox } from '../booking/Pickers'
import { CustomerDialog } from '../customers/CustomerDialog'
import { LinkedChip } from '../customers/LinkedChip'
import { card, Checkout } from '../payment/Checkout'
import { useBill } from '../payment/useBill'

const ALL = 'all'
type Line = { p: Product; qty: number }

/** /sale — ขายสินค้า: เลือกสินค้า แล้วชำระเงิน (?step=pay) · ออเดอร์สร้างและตัดสต็อกตอนยืนยันรับเงินเท่านั้น */
export function SalePage() {
  const { products, productGroups, customers } = useStore()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const fromHere = useLocation().key !== 'default'
  const [cart, setCart] = useState<Record<string, number>>({})
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [customerId, setCustomerId] = useState<string>()
  const [note, setNote] = useState('')
  const [q, setQ] = useState('')
  const [group, setGroup] = useState(ALL)
  const [creating, setCreating] = useState(false)
  const saved = useRef(false)

  const lines: Line[] = Object.entries(cart).map(([id, qty]) => ({ p: products.find((p) => p.id === id)!, qty }))
  const total = lines.reduce((s, l) => s + l.qty * l.p.price, 0)
  const linked = linkedCustomer(customers, phone, customerId)
  const buyer = linked ? { customerId: linked.id, name: name.trim() || linked.nickname } : name.trim() ? { name: name.trim() } : undefined
  const paying = params.get('step') === 'pay' && lines.length > 0
  // รีโหลด/เปิดลิงก์ ?step=pay ตอนตะกร้าว่าง: ตัดทิ้ง ไม่งั้นแตะสินค้าชิ้นแรกแล้วกระโดดไปหน้าจ่าย
  const staleStep = params.has('step') && !lines.length
  useEffect(() => {
    if (staleStep) setParams({}, { replace: true })
  }, [staleStep, setParams])

  const dirty = lines.length > 0 || !!note.trim() || !!name.trim() || !!phone.trim()
  const blocker = useBlocker(({ nextLocation }) => dirty && !saved.current && nextLocation.pathname !== '/sale')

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

  const done = () => {
    saved.current = true
    navigate('/', { replace: true })
  }
  // ต้องแสดงทั้งสองขั้น ไม่งั้นกดเมนูอื่นตอนอยู่ขั้นชำระเงินแล้วหน้าค้างเฉย ๆ
  const leaveDialog = blocker.state === 'blocked' && (
    <Modal title="ทิ้งบิลขายนี้?" onClose={() => blocker.reset()}>
      <p className="px-5 py-4">ยังไม่ได้รับเงิน รายการที่เลือกไว้จะหายไป</p>
      <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
        <Button variant="outline" onClick={() => blocker.reset()}>ขายต่อ</Button>
        <Button variant="destructive" onClick={() => blocker.proceed()}>ทิ้งบิล</Button>
      </footer>
    </Modal>
  )
  if (paying)
    return (
      <>
        <SalePay lines={lines} buyer={buyer} phone={phone.trim() || undefined} note={note.trim() || undefined} back={() => navigate(-1)} done={done} />
        {leaveDialog}
      </>
    )

  return (
    <div className="flex h-full flex-col overflow-y-auto lg:grid lg:grid-cols-[23rem_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:overflow-hidden">
      <header className="order-1 m-3 mb-0 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-wood-200 bg-white p-3 lg:col-start-2 lg:row-start-1 lg:m-4 lg:mb-0">
        <Button variant="ghost" size="icon" aria-label="กลับ" title="กลับ" onClick={() => (fromHere ? navigate(-1) : navigate('/'))}><ArrowLeft /></Button>
        <h1 className="text-xl font-bold">ขายสินค้า</h1>
        <p className="text-sm text-ink/60">{thaiDate(todayISO())}</p>
      </header>

      <aside aria-label="สินค้า" className="order-2 shrink-0 space-y-3 border-wood-200 bg-wood-50 p-3 lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:border-r">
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
      </aside>

      <div className="order-3 shrink-0 space-y-3 p-3 lg:col-start-2 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto lg:px-4">

        <section className={`${card} space-y-2`} aria-label="ผู้ซื้อ">
          <h2 className="text-sm font-medium">ผู้ซื้อ <span className="font-normal text-ink/60">(ไม่บังคับ)</span></h2>
          <div className="flex flex-wrap items-center gap-2">
            <Input className="w-40" inputMode="tel" aria-label="เบอร์โทรผู้ซื้อ" placeholder="เบอร์โทร" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Input className="w-44" aria-label="ชื่อผู้ซื้อ" placeholder={linked?.nickname ?? 'ชื่อ / ชื่อเล่น'} value={name} onChange={(e) => setName(e.target.value)} />
            {linked ? (
              <LinkedChip customer={linked} label="ยกเลิกการผูกลูกค้า" onClear={() => { setCustomerId(undefined); setPhone('') }} />
            ) : (
              <Button variant="outline" size="icon" aria-label="สร้างลูกค้าใหม่" title="สร้างลูกค้าใหม่" onClick={() => setCreating(true)}><UserPlus /></Button>
            )}
          </div>
          <Input aria-label="หมายเหตุ" placeholder="หมายเหตุ" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </section>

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
      </div>

      <footer className="sticky bottom-0 order-4 mt-auto flex items-center gap-3 border-t border-wood-200 bg-white px-3 py-2.5 lg:col-start-2 lg:row-start-3 lg:px-4 lg:py-3">
        <div className="flex-1">
          <span className="text-sm text-ink/60">ยอดรวม </span>
          <span className="text-2xl font-bold tabular-nums">฿{baht(total)}</span>
        </div>
        <Button size="lg" className="min-w-40" disabled={!lines.length} onClick={() => setParams({ step: 'pay' })}>ชำระเงิน</Button>
      </footer>

      {creating && <CustomerDialog prefill={{ nickname: name, phone }} onSaved={setCustomerId} onClose={() => setCreating(false)} />}
      {leaveDialog}
    </div>
  )
}

function SalePay({ lines, buyer, phone, note, back, done }: { lines: Line[]; buyer: Order['buyer']; phone?: string; note?: string; back: () => void; done: () => void }) {
  const { sellProducts, withShift } = useStore()
  const picked = lines.map(({ p, qty }) => ({ productId: p.id, qty }))
  const order: Order = { id: '', orderNo: '', date: todayISO(), channelId: 'walkin', status: 'completed', guests: [], payments: [], tip: 0, products: lines.map(({ p, qty }) => ({ id: p.id, productId: p.id, name: p.name, qty, price: p.price })) }
  const bill = useBill(order)
  const [payNote, setPayNote] = useState('')
  const [sent, setSent] = useState(false)

  const submit = () =>
    withShift(() => {
      const err = sellProducts(picked, bill.payments(), bill.use(), { buyer, phone, note, payNote: payNote.trim() || undefined })
      if (err) return void toast.error(err)
      setSent(true)
      toast.success('บันทึกการขายแล้ว')
      done()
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
