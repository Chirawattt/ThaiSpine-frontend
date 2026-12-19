import { CircleCheck, Clock, HandCoins, HandHeart, RotateCcw, Star, User } from 'lucide-react'
import { useStore } from '../../mock/store'
import { StaffAvatar } from '@/components/StaffAvatar'
import { DndContext, MouseSensor, TouchSensor, useDraggable, useSensor, useSensors, type DragEndEvent, type Modifier } from '@dnd-kit/core'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DAY_END, DAY_START, hhmm, nowMinutes, paymentStatus } from '../../lib/format'
import { paymentLabel } from '../../lib/labels'
import type { Guest, Item, Order, OrderStatus, PaymentStatus } from '../../types'

const SLOT = 30
const SLOT_W = 80
const LABEL_W = 168
const ROW_H = 84
const ROW_PITCH = ROW_H + 1 // + เส้นขอบล่างของแถว
const STEP_MIN = 15
const STEP_W = (STEP_MIN / SLOT) * SLOT_W
/** การ์ดที่แคบกว่านี้แสดงสถานะชำระเป็นไอคอน (ป้ายข้อความห้ามตัดบรรทัด) */
const BADGE_TEXT_MIN_W = 150
const px = (min: number) => ((min - DAY_START) / SLOT) * SLOT_W

export interface Row {
  id: string
  title: string
  sub?: string
  queuePos?: number | null
  avatar?: { name: string; photo?: string }
  dim?: boolean
  /** สีป้ายหน้าชื่อแถว (สีห้องของเตียง) */
  accent?: string
}

export interface Card {
  rowId: string
  order: Order
  guest: Guest
  item: Item
}

// สีบนการ์ดบอกสถานะอย่างเดียว → ป้ายชำระเงินเป็นสีกลาง ค้างจ่ายใช้กรอบให้เด่นกว่า
const payTone: Record<PaymentStatus, string> = {
  paid: 'text-ink/55',
  partial: 'bg-white font-medium text-ink ring-1 ring-ink/25',
  unpaid: 'bg-white font-medium text-ink ring-1 ring-ink/25',
  refunded: 'text-ink/55',
}
const PayIcon = ({ pay }: { pay: PaymentStatus }) =>
  pay === 'paid' ? <CircleCheck size={15} className="text-ink/50" aria-hidden /> : pay === 'refunded' ? <RotateCcw size={15} className="text-ink/50" aria-hidden /> : <HandCoins size={15} className="text-ink" aria-hidden />

// ลากแล้วการ์ดจะดีดเข้าช่อง 15 นาที และเข้าแถวพอดี
const snapToGrid: Modifier = ({ transform }) => ({
  ...transform,
  x: Math.round(transform.x / STEP_W) * STEP_W,
  y: Math.round(transform.y / ROW_PITCH) * ROW_PITCH,
})

// 1 สถานะ = 1 สี (ตรงกับ statusDot ในแถบสรุปด้านบน)
const cardTone: Record<OrderStatus, string> = {
  booked: 'border border-zinc-300 border-l-zinc-500 bg-white text-ink',
  in_service: 'bg-honey-100 border-honey-500 text-ink',
  completed: 'bg-leaf-100 border-leaf-600 text-ink/70',
  no_show: 'bg-zinc-100 border-zinc-300 text-ink/45 line-through',
  cancelled: 'hidden',
}

export function BoardGrid({
  rows,
  cards,
  onEmpty,
  onCard,
  onMove,
  isToday,
  readOnly,
  corner,
}: {
  /** ของที่วางมุมซ้ายบนของตาราง (เหนือคอลัมน์ชื่อแถว) */
  corner: ReactNode
  isToday: boolean
  /** วันที่ผ่านมาแล้ว: ดูได้อย่างเดียว ลาก/จองใหม่ไม่ได้ */
  readOnly: boolean
  rows: Row[]
  cards: Card[]
  onEmpty: (rowId: string, minute: number) => void
  onCard: (orderId: string) => void
  onMove: (card: Card, start: number, rowId: string) => void
}) {
  const width = px(DAY_END)
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START + i * 60)
  const slots = Array.from({ length: (DAY_END - DAY_START) / SLOT }, (_, i) => DAY_START + i * SLOT)
  const [now, setNow] = useState(nowMinutes)
  // เดินตามเวลาจริง ไม่งั้นเส้นกับป้ายเวลาค้างจนกว่าจะมีอย่างอื่นทำให้วาดใหม่
  useEffect(() => {
    const timer = setInterval(() => setNow(nowMinutes()), 15_000)
    return () => clearInterval(timer)
  }, [])
  const showNow = isToday && now >= DAY_START && now < DAY_END
  const scroller = useRef<HTMLDivElement>(null)
  const justDragged = useRef(false)
  // เมาส์: ขยับ 6px ถึงเริ่มลาก (คลิกเฉย ๆ ยังเปิดรายละเอียด) · จอสัมผัส: กดค้าง 250ms ถึงลาก (ปัดเลื่อนตารางได้ตามปกติ)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  )

  const onDragEnd = ({ active, delta }: DragEndEvent) => {
    justDragged.current = true
    setTimeout(() => (justDragged.current = false), 0)
    const card = active.data.current as Card
    const dMin = Math.round(delta.x / STEP_W) * STEP_MIN
    const dRow = Math.round(delta.y / ROW_PITCH)
    if (!dMin && !dRow) return
    const idx = rows.findIndex((r) => r.id === card.rowId)
    const target = rows[Math.min(rows.length - 1, Math.max(0, idx + dRow))]
    onMove(card, card.item.start + dMin, target.id)
  }

  // เปิดหน้ามาให้เห็นช่วงเวลาปัจจุบัน (ย้อนไป 1 ชม.)
  // วันอื่น: เริ่มที่เวลาเปิดร้าน (คอมโพเนนต์ถูกสร้างใหม่เมื่อเปลี่ยนวัน)
  useEffect(() => {
    if (isToday) scroller.current?.scrollTo({ left: Math.max(0, px(nowMinutes() - 60)) })
  }, [isToday])

  return (
    <DndContext sensors={sensors} modifiers={[snapToGrid]} onDragEnd={onDragEnd}>
    <div ref={scroller} className="board-scroll h-full overflow-auto">
      <div className="relative" style={{ width: LABEL_W + width }}>
        <div className="sticky top-0 z-20 flex border-b border-wood-200 bg-paper">
          <div className="sticky left-0 z-30 flex shrink-0 border-r border-wood-200 bg-white" style={{ width: LABEL_W }}>{corner}</div>
          {hours.map((m) => (
            <div key={m} className="shrink-0 border-l border-wood-200 py-2 pl-1.5 text-xs text-ink/60" style={{ width: SLOT_W * 2 }}>
              {hhmm(m)}
            </div>
          ))}
          {/* อยู่ในหัวตารางจึงเห็นตลอดแม้เลื่อนลง · คอลัมน์ชื่อ (z-30) บังเมื่อเลื่อนเลยไป */}
          {showNow && (
            <span className="pointer-events-none absolute -bottom-px -translate-x-1/2 rounded bg-danger px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums" style={{ left: LABEL_W + px(now) }} aria-hidden>
              {hhmm(now)}
            </span>
          )}
        </div>

        {rows.map((row) => (
          <div key={row.id} className={`flex border-b border-wood-100 ${row.dim ? 'opacity-55' : ''}`}>
            <div className="sticky left-0 z-10 flex shrink-0 items-center gap-2.5 border-r border-wood-200 bg-white px-3" style={{ width: LABEL_W, height: ROW_H }}>
              {row.avatar && <StaffAvatar name={row.avatar.name} photo={row.avatar.photo} queuePos={row.queuePos} />}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 truncate font-medium">
                  {row.accent && <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: row.accent }} aria-hidden />}
                  <span className="truncate">{row.title}</span>
                </div>
                {row.sub && <div className="truncate text-xs text-ink/55">{row.sub}</div>}
              </div>
            </div>
            <div className="relative flex shrink-0" style={{ width, height: ROW_H }}>
              {slots.map((m) => (
                <div
                  key={m}
                  className={`shrink-0 border-l border-wood-100 ${readOnly ? '' : 'cursor-cell hover:bg-wood-100/70'}`}
                  style={{ width: SLOT_W }}
                  onClick={readOnly ? undefined : () => onEmpty(row.id, m)}
                />
              ))}
              {cards
                .filter((c) => c.rowId === row.id)
                .map((c) => (
                  <BoardCard key={c.item.id} card={c} readOnly={readOnly} onOpen={() => !justDragged.current && onCard(c.order.id)} />
                ))}
            </div>
          </div>
        ))}

        {showNow && (
          <div className="pointer-events-none absolute top-0 bottom-0 z-[5] w-0.5 bg-danger" style={{ left: LABEL_W + px(now) }} aria-label={`เวลาตอนนี้ ${hhmm(now)}`} />
        )}
      </div>
    </div>
    </DndContext>
  )
}

function BoardCard({ card, readOnly, onOpen }: { card: Card; readOnly: boolean; onOpen: () => void }) {
  const { services } = useStore()
  const { order, guest, item } = card
  // ย้ายได้เฉพาะคิวที่ยังไม่เริ่มบริการ และไม่ใช่วันที่ผ่านมาแล้ว
  const movable = order.status === 'booked' && !readOnly
  const { setNodeRef, listeners, attributes, transform, isDragging } = useDraggable({ id: item.id, data: card, disabled: !movable })

  const svc = services.find((s) => s.id === item.serviceId)!
  const pay = paymentStatus(order)
  const w = (item.duration / SLOT) * SLOT_W - 4
  const start = item.start + Math.round((transform?.x ?? 0) / STEP_W) * STEP_MIN
  const time = `${hhmm(start)} - ${hhmm(start + item.duration)}`
  const addonText = item.addons?.length ? ` + ${item.addons.map((a) => a.name).join(', ')}` : ''
  const full = `${guest.name}${item.isRequest ? ' (ลูกค้าขอหมอ)' : ''}, ${time} ${item.duration} นาที, ${svc.name}${addonText}, ${paymentLabel[pay]}${movable ? ', ลากเพื่อย้ายได้' : ''}`

  return (
    <button
      ref={setNodeRef}
      {...listeners}
      {...(movable ? attributes : {})}
      onClick={onOpen}
      aria-label={full}
      title={full}
      className={`absolute top-1.5 bottom-1.5 flex touch-manipulation flex-col justify-center gap-0.5 overflow-hidden rounded-md border-l-[3px] px-2 text-left text-xs transition-shadow duration-150 ${
        isDragging ? 'z-[15] cursor-grabbing opacity-90 shadow-lg ring-2 ring-wood-600' : `shadow-sm hover:ring-2 hover:ring-wood-200 ${movable ? 'cursor-grab' : ''}`
      } ${cardTone[order.status]}`}
      style={{ left: px(item.start) + 2, width: w, transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined }}
    >
      <span className="flex min-w-0 items-center gap-1">
        <User size={13} className="shrink-0 opacity-55" aria-hidden />
        <span className="min-w-0 truncate text-[13px] font-semibold">{guest.name}</span>
        {item.isRequest && <Star size={13} className="shrink-0 fill-amber-400 text-amber-500" aria-hidden />}
        <span className="ml-auto shrink-0">
          {w >= BADGE_TEXT_MIN_W ? <span className={`rounded-full px-1.5 py-px whitespace-nowrap ${payTone[pay]}`}>{paymentLabel[pay]}</span> : <PayIcon pay={pay} />}
        </span>
      </span>
      <span className="flex min-w-0 items-center gap-1">
        <Clock size={13} className="shrink-0 opacity-55" aria-hidden />
        <span className="truncate">
          <span className="font-medium">{time}</span> <span className="text-ink/55">{item.duration} นาที</span>
        </span>
      </span>
      <span className="flex min-w-0 items-center gap-1 text-ink/65">
        <HandHeart size={13} className="shrink-0 opacity-80" aria-hidden />
        <span className="truncate">{svc.name}{addonText}</span>
      </span>
    </button>
  )
}
