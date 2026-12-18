import { ArrowLeft, Star } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { baht, hhmm, itemTotal, thaiDate } from '@/lib/format'
import { payBlock } from '@/lib/payment'
import { useStore } from '@/mock/store'
import type { Order } from '@/types'
import { BillAdjust, BillTotals, PayRows } from './BillParts'
import { useBill } from './useBill'

const card = 'rounded-xl border border-wood-200 bg-white p-4'

/** /payment/:id — รับเงินของออเดอร์บริการ */
export function PaymentPage() {
  const { id } = useParams()
  return <Gate key={id} id={id} />
}

function Gate({ id }: { id?: string }) {
  const { orders } = useStore()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const fromHere = useLocation().key !== 'default'
  // มาจากหน้าจอง (ที่ถูกแทนที่ไปแล้ว) → กลับตารางคิว ไม่งั้นย้อนหน้าเดิม
  const back = () => (from ? navigate(from, { replace: true }) : fromHere ? navigate(-1) : navigate('/', { replace: true }))

  const order = orders.find((o) => o.id === id)
  // ตัดสินตอนเปิดหน้าครั้งเดียว: จ่ายครบแล้วหน้าจะได้ไม่กะพริบเป็นข้อความกันระหว่างย้อนกลับ
  const [blocked] = useState(() => payBlock(order))

  if (!order || blocked) {
    return (
      <div className="p-4">
        <div className="rounded-xl border border-dashed border-wood-200 bg-white px-6 py-12 text-center">
          <h1 className="font-medium">{blocked ?? 'ไม่พบออเดอร์'}</h1>
          <Button variant="outline" className="mt-3" onClick={back}><ArrowLeft /> กลับ</Button>
        </div>
      </div>
    )
  }
  return <Checkout order={order} back={back} />
}

function Checkout({ order, back }: { order: Order; back: () => void }) {
  const { services, staff, beds, channels, customers, pay, withShift } = useStore()
  const bill = useBill(order)
  const [note, setNote] = useState('')
  // กันกดซ้ำระหว่างรอย้อนกลับ (จ่ายบางส่วนกดสองครั้งจะรับเงินสองรอบ)
  const [sent, setSent] = useState(false)
  const channel = channels.find((c) => c.id === order.channelId)
  const starts = order.guests.flatMap((g) => g.items.map((i) => i.start))

  const submit = () =>
    withShift(() => {
      const err = pay(order.id, bill.payments(), bill.tipAmount, bill.use(), note)
      if (err) return void toast.error(err)
      setSent(true)
      toast.success(bill.kind === 'partial' ? `รับบางส่วนแล้ว ค้าง ฿${baht(bill.due - bill.sum)}` : 'รับเงินแล้ว')
      back()
    })

  return (
    <div className="flex h-full flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(22rem,30rem)] lg:grid-rows-[minmax(0,1fr)_auto] lg:overflow-hidden">
      <div className="shrink-0 space-y-3 p-3 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:p-4">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-wood-200 bg-white p-3">
          <Button variant="ghost" size="icon" aria-label="กลับ" title="กลับ" onClick={back}><ArrowLeft /></Button>
          <h1 className="text-xl font-bold">ชำระเงิน {order.orderNo}</h1>
          <p className="text-sm text-ink/60">{thaiDate(order.date)}{starts.length > 0 && ` เวลา ${hhmm(Math.min(...starts))} น.`}</p>
          <span className="rounded-full border border-wood-200 px-2 py-0.5 text-xs">{channel?.name}{order.agencyRef && ` ${order.agencyRef}`}</span>
        </header>

        <section className={card} aria-label="บริการ">
          {order.phone && !order.guests[0]?.customerId && <p className="mb-2 text-sm text-ink/70">โทร {order.phone}</p>}
          {order.note && <p className="mb-3 rounded-lg bg-honey-100 px-3 py-2 text-sm">{order.note}</p>}
          <div className="divide-y divide-wood-100">
            {order.guests.map((g, x) => {
              const customer = customers.find((c) => c.id === g.customerId)
              return (
                <div key={g.id} className="py-3 first:pt-0 last:pb-0">
                  <h2 className="font-semibold">
                    ลูกค้าคนที่ {x + 1}: {g.name}
                    {customer && <span className="ml-2 text-sm font-normal text-ink/60">{customer.phone}</span>}
                  </h2>
                  <ul>
                    {g.items.map((i) => (
                      <li key={i.id} className="mt-2 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p>{services.find((s) => s.id === i.serviceId)!.name} {i.duration} นาที</p>
                          {i.addons?.map((a) => <p key={a.id} className="text-sm text-ink/70">+ {a.name}</p>)}
                          <p className="flex flex-wrap items-center gap-x-1 text-sm text-ink/60">
                            {hhmm(i.start)}–{hhmm(i.start + i.duration)}, หมอ {staff.find((s) => s.id === i.staffId)?.nickname ?? 'ยังไม่ระบุ'}
                            {i.isRequest && <Star size={12} className="fill-honey-500 text-honey-500" aria-label="ลูกค้าขอ" />}, เตียง {beds.find((b) => b.id === i.bedId)?.name ?? 'ยังไม่ระบุ'}
                          </p>
                        </div>
                        <span className="font-medium tabular-nums">฿{baht(itemTotal(i))}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </section>

        <section className={card} aria-label="ส่วนลดและทิป"><BillAdjust bill={bill} /></section>

        <section className={card}>
          <label htmlFor="pay-note" className="text-sm font-medium">หมายเหตุการชำระเงิน</label>
          <Textarea id="pay-note" className="mt-1" rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </section>
      </div>

      <section aria-label="ช่องทางชำระ" className="shrink-0 space-y-3 border-wood-200 bg-wood-50 p-3 lg:col-start-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:p-4">
        <h2 className="font-semibold">เลือกช่องทางชำระ</h2>
        <PayRows bill={bill} tiles />
      </section>

      {/* จอแคบ: สรุปยอดไหลตามหน้า เหลือแค่ยอดกับปุ่มที่ติดด้านล่าง */}
      <div className="contents lg:col-start-2 lg:row-start-2 lg:block lg:border-t lg:border-l lg:border-wood-200">
        <div className="shrink-0 px-3 py-2 lg:px-4"><BillTotals bill={bill} /></div>
        <footer className="sticky bottom-0 shrink-0 space-y-2 border-t border-wood-200 bg-white px-3 py-2.5 lg:px-4 lg:py-3">
          <p className="flex items-baseline justify-between">
            <span className="font-medium">ต้องชำระ</span>
            <span className="text-2xl font-bold tabular-nums">฿{baht(bill.due)}</span>
          </p>
          {bill.tipAmount > 0 && bill.sum < bill.due && <p className="text-sm text-ink/60">ชำระบางส่วนใส่ทิปไม่ได้</p>}
          <div className="flex gap-2">
            <Button variant="outline" size="lg" className="flex-1" disabled={sent || bill.kind !== 'partial'} onClick={submit}>ชำระบางส่วน</Button>
            <Button size="lg" className="flex-[2]" disabled={sent || bill.kind !== 'full'} onClick={submit}>
              {bill.due === 0 && bill.covered > 0 ? 'ยืนยันตัดยอด' : 'ยืนยันรับเงิน'}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}
