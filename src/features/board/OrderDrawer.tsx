import { BedSingle, Check, Clock, HandCoins, HandHeart, MoveRight, Play, Printer, RotateCcw, ShoppingBag, Star, Ticket, UserRound, UserX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { baht, canEditAddons, isSaleOnly, DAY_END, DAY_START, hhmm, netByMethod, orderTotal, paidAmount, paymentStatus, thaiDateShort } from '../../lib/format'
import { methodLabel, paymentLabel, statusLabel } from '../../lib/labels'
import { cancelReasons } from '../../mock/data'
import { useStore } from '../../mock/store'
import type { Item, Order } from '../../types'
import { addonsFor, toItemAddons } from '../../lib/addon'
import { AddonPicker } from '../booking/AddonPicker'
import { ReceiptModal } from '../payment/ReceiptModal'

export function OrderDrawer({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const { orders, staff, beds, services, addons, channels, customers, payChannels, users, currentUserId, setStatus, setItemAddons, withShift } = useStore()
  const navigate = useNavigate()
  const [cancelling, setCancelling] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [refunding, setRefunding] = useState(false)
  const [reason, setReason] = useState('')
  const order = orders.find((o) => o.id === orderId)

  if (!order) return null

  const pay = paymentStatus(order)
  const channel = channels.find((c) => c.id === order.channelId)
  const total = orderTotal(order)
  // มีเงินรับอยู่: ต้องคืนก่อนจึงยกเลิกได้
  const hasMoney = !!order.receiptNo || order.payments.reduce((s, p) => s + p.amount, 0) > 0
  const noMoney = pay === 'unpaid' || pay === 'refunded'
  const role = users.find((u) => u.id === currentUserId)?.role
  const canRefund = role === 'owner' || role === 'manager'
  const set = async (status: typeof order.status, cancelReason?: string) => {
    const err = await setStatus(order.id, status, cancelReason)
    if (err) toast.error(err)
    return !err
  }
  const items = order.guests.flatMap((g) => g.items)
  const customerName = order.buyer?.name || order.packageSale?.customerName || order.guests.map((g) => g.name).join(', ')
  const phone = order.phone || customers.find((c) => c.id === (order.guests[0]?.customerId ?? order.buyer?.customerId))?.phone
  // บิลขายอย่างเดียวไม่มีคิว → ใช้เวลาปิดบิล/รับเงินแทน
  const billedAt = order.soldAt ?? order.payments[0]?.at
  const time = items.length
    ? `${hhmm(Math.min(...items.map((i) => i.start)))}–${hhmm(Math.max(...items.map((i) => i.start + i.duration)))}`
    : billedAt === undefined ? '' : hhmm(billedAt)

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined} className="w-full gap-0 bg-white sm:max-w-md">
        <header className="border-b border-wood-100 px-5 py-4 pr-12">
          <div>
            <div className="text-sm text-ink/55">ออเดอร์</div>
            <SheetTitle className="text-xl font-semibold">{order.orderNo}</SheetTitle>
            {order.receiptNo && <div className="text-sm text-ink/55">ใบเสร็จ {order.receiptNo}</div>}
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-full bg-wood-100 px-2 py-0.5 text-wood-800">{statusLabel[order.status]}</span>
              <span className={`rounded-full px-2 py-0.5 ${pay === 'paid' ? 'bg-leaf-100 text-leaf-600' : pay === 'refunded' ? 'bg-wood-100 text-ink/70' : 'bg-honey-100 text-honey-600'}`}>{paymentLabel[pay]}</span>
              {isSaleOnly(order) && <span className="rounded-full border border-wood-200 px-2 py-0.5">{order.packageSale ? 'ขายแพ็กเกจ' : order.voucherSale ? 'ขายวอเชอร์' : 'ขายสินค้า'}</span>}
            </div>
          </div>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-wood-100 pb-4 text-sm">
            <Info label={isSaleOnly(order) ? 'ผู้ซื้อ' : 'ลูกค้า'} value={customerName} />
            <Info label="เบอร์โทร" value={phone} />
            <Info label="วันที่และเวลา" value={`${thaiDateShort(order.date)}${time && ` · ${time}`}`} />
            <Info label="ช่องทางการจอง" value={isSaleOnly(order) ? '' : [channel?.name, order.agencyRef].filter(Boolean).join(' ')} />
          </dl>
          {order.note && <p className="rounded-lg bg-honey-100 px-3 py-2 text-sm">{order.note}</p>}
          {order.payNote && <p className="rounded-lg border border-wood-200 px-3 py-2 text-sm">หมายเหตุการชำระ: {order.payNote}</p>}

          {order.guests.map((g, gi) => (
            <section key={g.id}>
              <h3 className="mb-2 text-sm font-medium text-ink/60">
                ลูกค้าคนที่ {gi + 1}: <span className="text-ink">{g.name}</span>
              </h3>
              {g.items.map((i) => {
                const svc = services.find((s) => s.id === i.serviceId)!
                return (
                  <div key={i.id} className="rounded-lg border border-wood-100 p-3 text-sm">
                    <div className="flex justify-between font-medium">
                      <span className="flex items-center gap-1.5"><HandHeart className="size-4 shrink-0 text-wood-600" aria-hidden />{svc.name} {i.duration} นาที</span>
                      <span>฿{baht(i.price)}</span>
                    </div>
                    {i.addons?.map((a) => (
                      <div key={a.id} className="mt-0.5 flex justify-between text-ink/70"><span>+ {a.name}</span><span>฿{baht(a.price)}</span></div>
                    ))}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-ink/60 [&>span]:flex [&>span]:items-center [&>span]:gap-1">
                      <span><Clock className="size-3.5" aria-hidden />{hhmm(i.start)}–{hhmm(i.start + i.duration)}</span>
                      <span>
                        <UserRound className="size-3.5" aria-hidden />หมอ {staff.find((s) => s.id === i.staffId)?.nickname ?? 'ยังไม่ระบุ'}
                        {i.isRequest && <Star size={12} className="fill-amber-400 text-amber-500" aria-label="ลูกค้าขอ" />}
                      </span>
                      <span><BedSingle className="size-3.5" aria-hidden />เตียง {beds.find((b) => b.id === i.bedId)?.name ?? 'ยังไม่ระบุ'}</span>
                    </div>
                    {canEditAddons(order) && (() => {
                      const list = addonsFor(addons, services, i.serviceId)
                      if (!list.length) return null
                      const have = i.addons ?? []
                      const value = Object.fromEntries(have.filter((a) => list.some((x) => x.id === a.addonId)).map((a) => [a.addonId, a.optionId]))
                      return (
                        <div className="mt-3 space-y-2 rounded-lg bg-wood-50 p-3">
                          <AddonPicker list={list} value={value} onChange={async (sel) => {
                            // บริการเสริมที่ถูกปิด/เอาออกจากกลุ่มภายหลัง แต่เคยเลือกไว้ → คงไว้
                            const err = await setItemAddons(order.id, i.id, [...have.filter((a) => !list.some((x) => x.id === a.addonId)), ...toItemAddons(list, sel)])
                            if (err) toast.error(err)
                          }} />
                        </div>
                      )
                    })()}
                    {order.status === 'booked' && <MoveForm orderId={order.id} date={order.date} item={i} />}
                  </div>
                )
              })}
            </section>
          ))}

          {order.packageSale && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-ink/60"><Ticket className="size-4" aria-hidden />แพ็กเกจ</h3>
              <div className="flex justify-between rounded-lg border border-wood-100 p-3 text-sm">
                <span>{order.packageSale.name} — {order.packageSale.customerName}</span><span>฿{baht(order.packageSale.price)}</span>
              </div>
            </section>
          )}

          {order.voucherSale && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-ink/60"><Ticket className="size-4" aria-hidden />วอเชอร์</h3>
              <div className="rounded-lg border border-wood-100 p-3 text-sm">
                <div className="flex justify-between"><span>{order.voucherSale.name}</span><span>฿{baht(order.voucherSale.price)}</span></div>
                <p className="mt-1 font-medium tracking-wider break-all select-all">{order.voucherSale.codes.join(', ')}</p>
              </div>
            </section>
          )}

          {order.products && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-ink/60"><ShoppingBag className="size-4" aria-hidden />สินค้า</h3>
              <ul className="space-y-1 rounded-lg border border-wood-100 p-3 text-sm">
                {order.products.map((l) => (
                  <li key={l.id} className="flex justify-between"><span>{l.name} ×{l.qty}</span><span>฿{baht(l.qty * l.price)}</span></li>
                ))}
              </ul>
            </section>
          )}

          <dl className="space-y-1 border-t border-wood-100 pt-3 text-sm">
            {order.discount && <Line label={`${order.discount.packageId ? 'แพ็กเกจ' : order.discount.voucherId ? 'วอเชอร์' : 'โปรโมชั่น'} ${order.discount.name}`} value={`−฿${baht(order.discount.amount)}`} />}
            <Line label="ยอดรวม" value={`฿${baht(total)}`} strong />
            {order.redemptions?.map((r) => (
              <Line key={r.id} label={`ตัด${r.voucherId ? 'วอเชอร์' : 'แพ็กเกจ'} ${r.name}`} value={`฿${baht(r.amount)}`} />
            ))}
            {order.payments.map((p) => (
              <Line key={p.id} label={`${p.amount < 0 ? 'คืน' : 'รับ'}${methodLabel[p.method]}${p.channelId ? ` ${payChannels.find((c) => c.id === p.channelId)?.name ?? ''}` : ''} ${hhmm(p.at)}`} value={`${p.amount < 0 ? '−' : ''}฿${baht(Math.abs(p.amount))}`} />
            ))}
            {order.tip > 0 && <Line label="ทิป (จ่ายหมอแล้ว)" value={`฿${baht(order.tip)}`} />}
            {pay !== 'paid' && <Line label="คงเหลือ" value={`฿${baht(total - paidAmount(order))}`} strong />}
          </dl>

          {order.refunds?.map((r) => (
            <p key={r.id} className="rounded-lg border border-wood-200 px-3 py-2 text-sm">
              คืนเงิน ฿{baht(r.amount)} {thaiDateShort(r.date)} {hhmm(r.at)}{r.receiptNo && ` · ยกเลิกใบเสร็จ ${r.receiptNo}`} · เหตุผล: {r.reason}
            </p>
          ))}

          {order.status === 'cancelled' && <p className="text-sm text-danger">ยกเลิกแล้ว: {order.cancelReason}</p>}

          {refunding && hasMoney && <RefundForm order={order} onDone={() => setRefunding(false)} />}

          {cancelling && (
            <div className="space-y-2 rounded-lg border border-danger/30 p-3">
              <Field>
                <FieldLabel htmlFor="cancel-reason">เหตุผลที่ยกเลิก</FieldLabel>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger id="cancel-reason" className="w-full"><SelectValue placeholder="เลือกเหตุผล" /></SelectTrigger>
                  <SelectContent>
                    {cancelReasons.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setCancelling(false)}>ไม่ยกเลิก</Button>
                <Button variant="destructive" disabled={!reason} onClick={async () => { if (await set('cancelled', reason)) onClose() }}>
                  ยืนยันยกเลิกออเดอร์
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* แถวบน = จัดการคิว (กว้างเท่ากัน) · แถวล่าง = ชำระเงิน เต็มแถวเสมอ */}
        <footer className="space-y-2 border-t border-wood-100 px-5 py-3.5">
          <div className="flex gap-2 *:flex-1 *:px-2 empty:hidden">
            {order.status === 'booked' && <Button variant="outline" onClick={() => set('in_service')}><Play /> เริ่มบริการ</Button>}
            {order.status === 'in_service' && <Button variant="outline" onClick={() => set('completed')}><Check /> จบบริการ</Button>}
            {order.status === 'booked' && noMoney && <Button variant="outline" onClick={() => set('no_show')}><UserX /> ลูกค้าไม่มา</Button>}
            {['booked', 'in_service'].includes(order.status) && noMoney && !cancelling && (
              <Button variant="destructive" onClick={() => setCancelling(true)}><X /> ยกเลิก</Button>
            )}
            {pay === 'paid' && <Button variant="outline" onClick={() => setPrinting(true)}><Printer /> พิมพ์ใบเสร็จ</Button>}
            {hasMoney && canRefund && !refunding && <Button variant="outline" onClick={() => withShift(() => setRefunding(true))}><RotateCcw /> คืนเงิน</Button>}
          </div>
          {hasMoney && !canRefund && <p className="text-xs text-ink/55">คืนเงินหรือยกเลิกออเดอร์ที่รับเงินแล้ว: ให้เจ้าของหรือผู้จัดการสลับผู้ใช้ด้วย PIN</p>}
          {order.status !== 'cancelled' && order.status !== 'no_show' && pay !== 'paid' && (
            <Button size="lg" className="w-full" onClick={() => withShift(() => navigate(`/payment/${order.id}`))}><HandCoins /> ชำระเงิน</Button>
          )}
        </footer>
      </SheetContent>
      {printing && <ReceiptModal order={order} onClose={() => setPrinting(false)} />}
    </Sheet>
  )
}

function RefundForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const { refund } = useStore()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const paid = order.payments.reduce((s, p) => s + p.amount, 0)
  // ฟอร์มอยู่ท้ายรายการ เลื่อนให้เห็นทั้งกล่องตอนเปิด
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  const submit = async () => {
    setBusy(true)
    const err = await refund(order.id, paid, reason.trim())
    setBusy(false)
    if (err) return void toast.error(err)
    toast.success(`คืนเงิน ฿${baht(paid)} แล้ว`)
    onDone()
  }

  return (
    <div ref={box} className="space-y-2 rounded-lg border border-danger/30 p-3 text-sm">
      <p className="font-medium">คืนเงินทั้งออเดอร์ ฿{baht(paid)}</p>
      <ul className="list-disc pl-5 text-ink/70">
        {[...netByMethod(order)].map(([method, amount]) => (
          <li key={method}>{method === 'cash' ? `จ่ายเงินสดคืนลูกค้า ฿${baht(amount)} จากลิ้นชัก` : `คืน${methodLabel[method]} ฿${baht(amount)} — ร้านต้องทำรายการคืนเอง`}</li>
        ))}
        {order.tip > 0 && <li>ทิป ฿{baht(order.tip)} กลับเข้าลิ้นชัก — ถ้าหมอรับไปแล้ว ต้องเก็บคืน</li>}
        {order.receiptNo && <li>ใบเสร็จ {order.receiptNo} จะถูกยกเลิก</li>}
      </ul>
      <Field>
        <FieldLabel htmlFor="refund-reason">เหตุผลที่คืนเงิน</FieldLabel>
        <Input id="refund-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onDone}>ไม่คืน</Button>
        <Button variant="destructive" disabled={!reason.trim() || busy} onClick={submit}>ยืนยันคืนเงิน</Button>
      </div>
    </div>
  )
}

function Info({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-ink/55">{label}</dt>
      <dd className="mt-0.5 font-medium">{value || '-'}</dd>
    </div>
  )
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? 'font-semibold' : 'text-ink/70'}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

const NONE = 'none'
const startSlots = Array.from({ length: (DAY_END - DAY_START) / 15 }, (_, i) => DAY_START + i * 15)

// ทางเลือกแทนการลากการ์ด (WCAG 2.5.7): ย้ายด้วยการเลือกจากรายการ
function MoveForm({ orderId, date, item }: { orderId: string; date: string; item: Item }) {
  const { staffFor, bedsFor, moveItem } = useStore()
  const [open, setOpen] = useState(false)
  const [start, setStart] = useState(item.start)
  const [staffId, setStaffId] = useState(item.staffId ?? NONE)
  const [bedId, setBedId] = useState(item.bedId ?? NONE)
  const [error, setError] = useState('')

  if (!open)
    return (
      <Button variant="outline" className="mt-2" onClick={() => setOpen(true)}>
        <MoveRight /> ย้ายเวลา / หมอ / เตียง
      </Button>
    )

  return (
    <div className="mt-3 space-y-2 rounded-lg bg-wood-50 p-3">
      <div className="grid grid-cols-3 gap-2">
        <Field>
          <FieldLabel htmlFor={`mv-start-${item.id}`}>เวลาเริ่ม</FieldLabel>
          <Select value={String(start)} onValueChange={(v) => setStart(Number(v))}>
            <SelectTrigger id={`mv-start-${item.id}`} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {startSlots.filter((m) => m + item.duration <= DAY_END).map((m) => <SelectItem key={m} value={String(m)}>{hhmm(m)}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor={`mv-staff-${item.id}`}>หมอ</FieldLabel>
          <Select value={staffId} onValueChange={setStaffId}>
            <SelectTrigger id={`mv-staff-${item.id}`} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>ยังไม่ระบุ</SelectItem>
              {staffFor(date, item.serviceId, item.staffId).map((x) => <SelectItem key={x.id} value={x.id}>{x.nickname}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor={`mv-bed-${item.id}`}>เตียง</FieldLabel>
          <Select value={bedId} onValueChange={setBedId}>
            <SelectTrigger id={`mv-bed-${item.id}`} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>ยังไม่ระบุ</SelectItem>
              {bedsFor(item.serviceId, item.bedId).map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => { setOpen(false); setError('') }}>ยกเลิก</Button>
        <Button
          onClick={async () => {
            const err = await moveItem(orderId, item.id, { start, staffId: staffId === NONE ? null : staffId, bedId: bedId === NONE ? null : bedId })
            if (err) setError(err)
            else setOpen(false)
          }}
        >
          บันทึกการย้าย
        </Button>
      </div>
    </div>
  )
}
