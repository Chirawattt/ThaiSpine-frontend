import { ArrowLeft, Star } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { baht, hhmm, itemTotal, thaiDate } from '@/lib/format'
import { payBlock } from '@/lib/payment'
import { useStore } from '@/mock/store'
import type { Order } from '@/types'
import { card, Checkout } from './Checkout'
import { ReceiptModal } from './ReceiptModal'
import { useBill } from './useBill'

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
  return <ServicePay order={order} back={back} />
}

function ServicePay({ order, back }: { order: Order; back: () => void }) {
  const { services, staff, beds, channels, customers, pay, withShift } = useStore()
  const bill = useBill(order)
  const [note, setNote] = useState('')
  // กันกดซ้ำระหว่างรอย้อนกลับ (จ่ายบางส่วนกดสองครั้งจะรับเงินสองรอบ)
  const [sent, setSent] = useState(false)
  // จ่ายครบ → แสดงใบเสร็จก่อน ปิดแล้วค่อยกลับ
  const [paid, setPaid] = useState(false)
  const channel = channels.find((c) => c.id === order.channelId)
  const starts = order.guests.flatMap((g) => g.items.map((i) => i.start))

  const submit = () =>
    withShift(async () => {
      setSent(true)
      const err = await pay(order.id, bill.payments(), bill.tipAmount, note, bill.due - bill.tipAmount)
      if (err) {
        setSent(false)
        return void toast.error(err)
      }
      toast.success(bill.kind === 'partial' ? `รับบางส่วนแล้ว ค้าง ฿${baht(bill.due - bill.sum)}` : 'รับเงินแล้ว')
      if (bill.kind === 'full') setPaid(true)
      else back()
    })

  return (
    <>
    {paid && <ReceiptModal order={order} onClose={back} />}
    <Checkout
      bill={bill}
      note={note}
      onNote={setNote}
      partial
      sent={sent}
      onConfirm={submit}
      header={
        <>
          <Button variant="ghost" size="icon" aria-label="กลับ" title="กลับ" onClick={back}><ArrowLeft /></Button>
          <h1 className="text-xl font-bold">ชำระเงิน {order.orderNo}</h1>
          <p className="text-sm text-ink/60">{thaiDate(order.date)}{starts.length > 0 && ` เวลา ${hhmm(Math.min(...starts))} น.`}</p>
          <span className="rounded-full border border-wood-200 px-2 py-0.5 text-xs">{channel?.name}{order.agencyRef && ` ${order.agencyRef}`}</span>
        </>
      }
    >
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
    </Checkout>
    </>
  )
}
