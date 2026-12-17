import { Plus, ShoppingBag, Ticket } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DAY_START, hhmm, isISODate, nowMinutes, paymentStatus, todayISO } from '../../lib/format'
import { typeName } from '../../lib/staff'
import { useStore, type MovePatch } from '../../mock/store'
import { BookingModal, type BookingInit } from '../booking/BookingModal'
import { PaymentModal } from '../payment/PaymentModal'
import { SellProductsModal } from '../payment/SellProductsModal'
import { SellVoucherModal, SoldCodesModal } from '../payment/SellVoucherModal'
import { statusDot } from '../../lib/labels'
import { bedLive, placeOf } from '../../lib/room'
import { BoardGrid, type Card, type Row } from './BoardGrid'
import { DateNav } from './DateNav'
import { OrderDrawer } from './OrderDrawer'

const NONE = '__none'

export function BoardPage() {
  const { orders, staff, staffTypes, beds, rooms, floors, bedsOnDate, staffOnDate, withShift, moveItem, settings } = useStore()
  // วันที่อยู่ใน URL (?date=YYYY-MM-DD) → รีเฟรช/แชร์ลิงก์แล้วยังเป็นวันเดิม
  const [params, setParams] = useSearchParams()
  const today = todayISO()
  const date = isISODate(params.get('date')) ? params.get('date')! : today
  const setDate = (d: string) => setParams(d === today ? {} : { date: d }, { replace: true })
  const isToday = date === today
  const isPast = date < today
  const [view, setView] = useState<'staff' | 'bed'>(settings.boardView)
  const [booking, setBooking] = useState<BookingInit | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [paying, setPaying] = useState<string | null>(null)
  const [selling, setSelling] = useState(false)
  const [sale, setSale] = useState<{ productId: string; qty: number }[] | null>(null)
  // ขายวอเชอร์: {} = เลือก · {campaignId} = ชำระเงิน
  const [voucher, setVoucher] = useState<{ campaignId?: string } | null>(null)
  const [codes, setCodes] = useState<string[] | null>(null)

  const move = (c: Card, start: number, rowId: string) => {
    const target = rowId === NONE ? null : rowId
    const patch: MovePatch = view === 'staff' ? { start, staffId: target } : { start, bedId: target }
    const before: MovePatch = { start: c.item.start, staffId: c.item.staffId, bedId: c.item.bedId, isRequest: c.item.isRequest }
    const err = moveItem(c.order.id, c.item.id, patch)
    if (err) return void toast.error(`ย้ายไม่ได้: ${err}`)
    const where =
      view === 'staff'
        ? target ? `หมอ${staff.find((s) => s.id === target)!.nickname}` : 'ยังไม่ระบุหมอ'
        : target ? `เตียง ${beds.find((b) => b.id === target)!.name}` : 'ยังไม่ระบุเตียง'
    toast.success(`ย้าย ${c.guest.name} ไป ${hhmm(start)} - ${hhmm(start + c.item.duration)} ${where}`, {
      duration: 6000,
      action: {
        label: 'เลิกทำ',
        onClick: () => {
          const e = moveItem(c.order.id, c.item.id, before)
          if (e) toast.error(`เลิกทำไม่ได้: ${e}`)
        },
      },
    })
  }

  const active = orders.filter((o) => o.date === date && o.status !== 'cancelled' && o.guests.length > 0)
  const cards: Card[] = active.flatMap((order) =>
    order.guests.flatMap((guest) =>
      guest.items.map((item) => ({ order, guest, item, rowId: (view === 'staff' ? item.staffId : item.bedId) ?? NONE })),
    ),
  )
  const unassigned = cards.filter((c) => c.rowId === NONE).length

  const rows: Row[] =
    view === 'staff'
      ? [
          { id: NONE, title: 'ยังไม่ระบุหมอ', sub: unassigned ? `${unassigned} รายการ` : 'ไม่มีรายการค้าง' },
          ...staffOnDate(date).map((s) => ({ id: s.id, title: s.nickname, sub: typeName(staffTypes, s), queuePos: isToday ? s.queuePos : null, avatar: { name: s.nickname, photo: s.photo } })),
          // วันนี้: แสดงคนที่ยังไม่เข้างานไว้ท้ายตาราง (จางลง)
          ...(isToday ? staff.filter((s) => !s.working && (s.active || cards.some((c) => c.item.staffId === s.id))).map((s) => ({ id: s.id, title: s.nickname, sub: 'ยังไม่เข้างาน', dim: true, avatar: { name: s.nickname, photo: s.photo } })) : []),
        ]
      : [{ id: NONE, title: 'ยังไม่ระบุเตียง', sub: unassigned ? `${unassigned} รายการ` : 'ไม่มีรายการค้าง' }, ...bedsOnDate(date).map((b) => ({ id: b.id, title: b.name, sub: placeOf(b, rooms, floors), accent: rooms.find((r) => r.id === b.roomId)?.color || undefined, dim: !bedLive(b, rooms, floors) }))]

  const counts = {
    booked: active.filter((o) => o.status === 'booked').length,
    inService: active.filter((o) => o.status === 'in_service').length,
    completed: active.filter((o) => o.status === 'completed').length,
    unpaid: active.filter((o) => o.status !== 'no_show' && paymentStatus(o) !== 'paid').length,
  }

  const firstSlot = isToday ? Math.max(DAY_START, Math.ceil(nowMinutes() / 30) * 30) : DAY_START

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pt-5 pb-4">
        <h1 className="text-2xl font-semibold">ตารางคิว</h1>
        <DateNav date={date} onChange={setDate} />

        <dl className="ml-auto flex gap-4 text-sm text-ink/60">
          <Stat label="จองแล้ว" value={counts.booked} dot={statusDot.booked} />
          <Stat label="กำลังนวด" value={counts.inService} dot={statusDot.in_service} />
          <Stat label="เสร็จแล้ว" value={counts.completed} dot={statusDot.completed} />
          <Stat label="ยังไม่ชำระ" value={counts.unpaid} />
        </dl>

        <ToggleGroup
          type="single"
          variant="outline"
          spacing={0}
          value={view}
          onValueChange={(v) => v && setView(v as 'staff' | 'bed')}
          aria-label="มุมมอง"
        >
          {(['staff', 'bed'] as const).map((v) => (
            <ToggleGroupItem key={v} value={v} className="px-3.5 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900">
              {v === 'staff' ? 'ตามหมอ' : 'ตามเตียง'}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <Button variant="outline" onClick={() => withShift(() => setSelling(true))}>
          <ShoppingBag /> ขายสินค้า
        </Button>
        <Button variant="outline" onClick={() => withShift(() => setVoucher({}))}>
          <Ticket /> ขายวอเชอร์
        </Button>
        <Button
          disabled={isPast}
          title={isPast ? 'วันที่ผ่านมาแล้วจองไม่ได้' : undefined}
          onClick={() => setBooking({ date, start: firstSlot })}
        >
          <Plus /> จองคิว
        </Button>
      </header>

      <div className="min-h-0 flex-1">
        <BoardGrid
          key={date}
          rows={rows}
          cards={cards}
          isToday={isToday}
          readOnly={isPast}
          onCard={setSelected}
          onMove={move}
          onEmpty={(rowId, start) =>
            setBooking({ date, start, ...(view === 'staff' ? { staffId: rowId === NONE ? null : rowId } : { bedId: rowId === NONE ? null : rowId }) })
          }
        />
      </div>

      {booking && <BookingModal init={booking} onClose={() => setBooking(null)} />}
      {selected && (
        <OrderDrawer
          orderId={selected}
          onClose={() => setSelected(null)}
          onPay={(id) => withShift(() => setPaying(id))}
        />
      )}
      {paying && <PaymentModal orderId={paying} onClose={() => setPaying(null)} />}
      {selling && <SellProductsModal onClose={() => setSelling(false)} onNext={(l) => { setSelling(false); setSale(l) }} />}
      {sale && <PaymentModal sale={sale} onClose={() => setSale(null)} />}
      {voucher && !voucher.campaignId && <SellVoucherModal onPick={(campaignId) => setVoucher({ campaignId })} onClose={() => setVoucher(null)} />}
      {voucher?.campaignId && <PaymentModal voucherSale={{ campaignId: voucher.campaignId }} onSold={setCodes} onClose={() => setVoucher(null)} />}
      {codes && <SoldCodesModal codes={codes} onClose={() => setCodes(null)} />}
    </div>
  )
}

function Stat({ label, value, dot }: { label: string; value: number; dot?: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {dot && <span className={`size-2.5 rounded-full ${dot}`} aria-hidden />}
      <dt>{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  )
}
