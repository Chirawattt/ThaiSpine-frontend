import { ArrowLeft, Check, UserPlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useBlocker, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { addonsFor, toItemAddons } from '@/lib/addon'
import { busySpans, draftProblem, draftSpans, firstSlot, itemStarts, overlaps, type GuestDraft, type ItemDraft, type Resource } from '@/lib/booking'
import { samePhone } from '@/lib/customer'
import { baht, DAY_END, DAY_START, hhmm, isISODate, nowMinutes, todayISO } from '@/lib/format'
import { useStore } from '@/mock/store'
import { DateNav } from '../board/DateNav'
import { CustomerDialog } from '../customers/CustomerDialog'
import { PaymentModal } from '../payment/PaymentModal'
import { GuestCard, type Step } from './GuestCard'
import { BedPicker, ServicePicker, StaffPicker } from './Pickers'

const slots = Array.from({ length: (DAY_END - DAY_START) / 15 }, (_, i) => DAY_START + i * 15)
const steps: { id: Step; label: string }[] = [
  { id: 'service', label: 'บริการ' },
  { id: 'staff', label: 'หมอนวด' },
  { id: 'bed', label: 'เตียง' },
]

const kinds = [
  { id: 'walkin', label: 'Walk-in' },
  { id: 'booking', label: 'จอง' },
  { id: 'agency', label: 'เอเจนซี่' },
] as const

let seq = 0
const newItem = (patch?: Partial<ItemDraft>): ItemDraft => ({ key: `i${++seq}`, serviceId: '', duration: 0, staffId: null, bedId: null, isRequest: false, addons: {}, ...patch })
const newGuest = (item = newItem(), patch?: Partial<GuestDraft>): GuestDraft => ({ key: `g${++seq}`, name: '', phone: '', items: [item], ...patch })

/** /booking?date=&start=&staff=&bed=&customer= */
export function BookingPage() {
  const store = useStore()
  const { orders, customers, services, addons, channels, settings, staffOnDate, staffFor, bedsFor, staff, beds, addOrder, withShift } = store
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const fromHere = useLocation().key !== 'default'
  const today = todayISO()

  const [date, setDate] = useState(() => {
    const d = params.get('date')
    return isISODate(d) && d > today ? d : today
  })
  const [start, setStart] = useState(() => {
    const s = Number(params.get('start')) || firstSlot(date === today, nowMinutes())
    return Math.min(Math.max(DAY_START, Math.floor(s / 15) * 15), DAY_END - 15)
  })
  const [guests, setGuests] = useState<GuestDraft[]>(() => {
    const c = customers.find((x) => x.id === params.get('customer'))
    const staffId = staff.find((s) => s.id === params.get('staff'))?.id ?? null
    const bedId = beds.find((b) => b.id === params.get('bed'))?.id ?? null
    return [newGuest(newItem({ staffId, bedId, isRequest: !!staffId }), { customerId: c?.id, phone: c?.phone ?? '' })]
  })
  const [channelId, setChannelId] = useState('walkin')
  const [agencyRef, setAgencyRef] = useState('')
  const [note, setNote] = useState('')
  const [focus, setFocus] = useState<{ key: string; step: Step }>(() => ({ key: guests[0].items[0].key, step: 'service' }))
  const [creating, setCreating] = useState<string | null>(null)
  const [paying, setPaying] = useState<string | null>(null)
  const [error, setError] = useState('')
  const saved = useRef(false)
  const picker = useRef<HTMLElement>(null)

  /** เลือกว่าฝั่งตัวเลือกจะแก้ช่องไหน — จอแคบตัวเลือกอยู่ด้านล่าง จึงเลื่อนลงไปให้ */
  const show = (next: { key: string; step: Step }) => {
    setFocus(next)
    if (window.innerWidth < 1024) picker.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const items = guests.flatMap((g) => g.items)
  const dirty = guests.length > 1 || items.some((i) => i.duration) || !!note.trim() || guests.some((g) => g.name.trim() || (g.phone && !g.customerId))
  const blocker = useBlocker(() => dirty && !saved.current)

  // บริการที่กำลังเลือกอยู่ (ถูกลบไปแล้ว → กลับไปรายการแรก)
  const gi = Math.max(0, guests.findIndex((g) => g.items.some((i) => i.key === focus.key)))
  const n = Math.max(0, guests[gi].items.findIndex((i) => i.key === focus.key))
  const item = guests[gi].items[n]
  const from = itemStarts(start, guests[gi].items)[n]
  const active = { key: item.key, step: focus.step }
  // ขั้นหมอ/เตียงต้องรู้ระยะเวลาก่อน
  const step: Step = item.duration ? focus.step : 'service'

  const channel = channels.find((c) => c.id === channelId)!
  const open = channels.filter((c) => c.active)
  const sameKind = open.filter((c) => c.kind === channel.kind)
  // เบอร์ตรงมาก่อน (พิมพ์เบอร์คนอื่นทับ = เปลี่ยนลูกค้า) ไม่ตรงใครค่อยใช้คนที่เลือกไว้
  const linkedOf = (g: GuestDraft) => customers.find((c) => samePhone(c.phone, g.phone)) ?? customers.find((c) => c.id === g.customerId)
  const spansFor = (all: GuestDraft[], exceptKey: string) => (kind: Resource, id: string) => [...busySpans(orders, kind, id, date), ...draftSpans(all, start, kind, id, exceptKey)]
  const nameOf = (kind: Resource, id: string) => (kind === 'staffId' ? `หมอ${staff.find((s) => s.id === id)?.nickname}` : `เตียง ${beds.find((b) => b.id === id)?.name}`)

  const price = (i: ItemDraft) =>
    (services.find((s) => s.id === i.serviceId)?.variants.find((v) => v.duration === i.duration)?.price ?? 0) +
    toItemAddons(addonsFor(addons, services, i.serviceId), i.addons).reduce((s, a) => s + a.price, 0)
  const total = items.reduce((s, i) => s + price(i), 0)
  const ends = Math.max(...guests.map((g) => start + g.items.reduce((s, i) => s + i.duration, 0)))

  // บันทึกแล้วออเดอร์นี้จะ "ชน" ตัวเอง จึงไม่ต้องตรวจซ้ำตอนเปิดหน้าชำระ
  const clash = paying ? null : draftProblem(guests, start, orders, date, nameOf)
  const needRef = channel.kind === 'agency' && settings.requireAgencyRef && !agencyRef.trim()
  const problem = clash ?? (needRef ? `กรอกรหัสอ้างอิง ${channel.name}` : null)

  const updateGuest = (key: string, patch: (g: GuestDraft) => Partial<GuestDraft>) => setGuests((all) => all.map((g) => (g.key === key ? { ...g, ...patch(g) } : g)))
  const updateItem = (key: string, patch: Partial<ItemDraft>) => {
    setError('')
    setGuests((all) => all.map((g) => ({ ...g, items: g.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) })))
  }

  /** เลือกบริการแล้วเติมหมอตามคิว + เตียงว่างให้อัตโนมัติ (แก้ได้) */
  const pickService = (serviceId: string, duration: number) => {
    setError('')
    setGuests((all) =>
      all.map((g) => ({
        ...g,
        items: g.items.map((i, k) => {
          if (i.key !== item.key) return i
          const next = { ...i, serviceId, duration, addons: i.serviceId === serviceId ? i.addons : {} }
          const at = itemStarts(start, g.items)[k]
          const spans = spansFor(all, i.key)
          const free = (kind: Resource, id: string) => !overlaps(spans(kind, id), at, at + duration)
          const queue = staffFor(date, serviceId)
          // หมอคนที่เลือกไว้ทำบริการนี้ไม่ได้ → จัดใหม่ตามคิว
          if (next.staffId && !queue.some((s) => s.id === next.staffId)) Object.assign(next, { staffId: null, isRequest: false })
          next.staffId ??= queue.find((s) => free('staffId', s.id))?.id ?? null
          const choices = bedsFor(serviceId)
          if (!choices.some((b) => b.id === next.bedId)) next.bedId = choices.find((b) => free('bedId', b.id))?.id ?? null
          return next
        }),
      })),
    )
  }

  const changeDate = (d: string) => {
    if (d < today) return
    setDate(d)
    // หมอที่ไม่ได้ทำงานวันใหม่ต้องเลือกใหม่
    const onDate = new Set(staffOnDate(d).map((s) => s.id))
    setGuests((all) => all.map((g) => ({ ...g, items: g.items.map((i) => (i.staffId && !onDate.has(i.staffId) ? { ...i, staffId: null, isRequest: false } : i)) })))
  }

  const addItem = (guestKey: string) => {
    const i = newItem()
    updateGuest(guestKey, (g) => ({ items: [...g.items, i] }))
    show({ key: i.key, step: 'service' })
  }
  const addGuest = () => {
    const g = newGuest()
    setGuests((all) => [...all, g])
    show({ key: g.items[0].key, step: 'service' })
  }

  const after = items[items.findIndex((i) => i.key === item.key) + 1]
  const next = step === 'service' ? { key: item.key, step: 'staff' as Step } : step === 'staff' ? { key: item.key, step: 'bed' as Step } : after ? { key: after.key, step: 'service' as Step } : null

  const boardPath = date === today ? '/' : `/?date=${date}`
  const done = () => navigate(boardPath, { replace: true })

  const submit = (pay: boolean) => {
    const run = () => {
      const res = addOrder({
        channelId,
        agencyRef: channel.kind === 'agency' && agencyRef.trim() ? agencyRef.trim() : undefined,
        phone: guests[0].phone.trim() || undefined,
        note: note.trim() || undefined,
        date,
        status: 'booked',
        payments: [],
        tip: 0,
        guests: guests.map((g, x) => {
          const linked = linkedOf(g)
          const starts = itemStarts(start, g.items)
          return {
            id: `g${Date.now()}-${x}`,
            name: g.name.trim() || linked?.nickname || (channel.kind === 'walkin' ? 'Walk-in' : `ลูกค้า ${x + 1}`),
            customerId: linked?.id,
            items: g.items.map((i, y) => {
              const extra = toItemAddons(addonsFor(addons, services, i.serviceId), i.addons)
              return {
                id: `i${Date.now()}-${x}-${y}`,
                serviceId: i.serviceId,
                duration: i.duration,
                price: services.find((s) => s.id === i.serviceId)!.variants.find((v) => v.duration === i.duration)!.price,
                start: starts[y],
                staffId: i.staffId,
                bedId: i.bedId,
                isRequest: i.isRequest,
                addons: extra.length ? extra : undefined,
              }
            }),
          }
        }),
      })
      if ('error' in res) return setError(res.error)
      saved.current = true
      toast.success('บันทึกการจองแล้ว')
      if (pay) setPaying(res.id)
      else done()
    }
    // เปิดกะก่อนค่อยบันทึก: ถ้ายกเลิกการเปิดกะจะยังไม่มีออเดอร์ค้าง
    if (pay) withShift(run)
    else run()
  }

  const stepDone = (s: Step) => (s === 'service' ? !!item.duration : s === 'staff' ? !!item.staffId : !!item.bedId)

  return (
    <div className="flex h-full flex-col overflow-y-auto lg:grid lg:grid-cols-[23rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto] lg:overflow-hidden">
      <aside ref={picker} aria-label="ตัวเลือก" className="order-2 flex shrink-0 flex-col border-wood-200 bg-wood-50 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:border-r">
        <p className="mx-3 mt-3 rounded-lg bg-wood-100 py-1.5 text-center text-sm font-medium text-wood-800" role="status">
          เลือกสำหรับลูกค้าคนที่ {gi + 1}{guests[gi].items.length > 1 && ` · บริการที่ ${n + 1}`}
        </p>
        <div className="p-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {step === 'service' && <ServicePicker item={item} onPick={pickService} onAddons={(v) => updateItem(item.key, { addons: v })} />}
          {step === 'staff' && <StaffPicker item={item} date={date} from={from} spans={spansFor(guests, item.key)} onPick={(id) => updateItem(item.key, { staffId: id, isRequest: id === item.staffId && item.isRequest })} />}
          {step === 'bed' && <BedPicker item={item} from={from} spans={spansFor(guests, item.key)} onPick={(id) => updateItem(item.key, { bedId: id })} />}
        </div>
        {next && (
          <div className="border-t border-wood-200 p-3">
            <Button variant="outline" size="lg" className="w-full" disabled={!item.duration} onClick={() => setFocus(next)}>ถัดไป</Button>
          </div>
        )}
      </aside>

      <div className="order-1 shrink-0 space-y-3 p-3 lg:col-start-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:p-4">
        <header className="space-y-3 rounded-xl border border-wood-200 bg-white p-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button variant="ghost" size="icon" aria-label="กลับ" title="กลับ" onClick={() => (fromHere ? navigate(-1) : done())}><ArrowLeft /></Button>
            <h1 className="text-xl font-bold">จองคิว</h1>
            {/* เลือกประเภทก่อน แล้วค่อยเลือกช่องทาง — แถบอยู่ขวาบนเสมอ รายการโผล่ใต้แถบ (จอกว้างโผล่ทางซ้าย) จึงไม่ขยับหนีตอนกด */}
            <div className="flex w-full flex-col items-end gap-2 sm:ml-auto sm:w-auto xl:flex-row-reverse xl:items-center">
              <ToggleGroup type="single" variant="outline" spacing={0} className="w-full" aria-label="ประเภทช่องทาง" value={channel.kind} onValueChange={(v) => { const first = open.find((c) => c.kind === v); if (first) setChannelId(first.id) }}>
                {kinds.filter((k) => open.some((c) => c.kind === k.id)).map((k) => (
                  <ToggleGroupItem key={k.id} value={k.id} className="h-11 flex-1 border-wood-600 text-base text-wood-900 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground sm:w-28">{k.label}</ToggleGroupItem>
                ))}
              </ToggleGroup>
              {sameKind.length > 1 && (
                <Select value={channelId} onValueChange={setChannelId}>
                  <SelectTrigger className="w-full xl:w-52" aria-label="ช่องทาง"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {sameKind.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DateNav date={date} min={today} onChange={changeDate} />
            <Select value={String(start)} onValueChange={(v) => setStart(Number(v))}>
              <SelectTrigger className="w-28" aria-label="เวลาเริ่ม"><SelectValue /></SelectTrigger>
              <SelectContent>
                {slots.map((m) => <SelectItem key={m} value={String(m)}>{hhmm(m)}</SelectItem>)}
              </SelectContent>
            </Select>
            {ends > start && <span className="text-sm text-ink/60">ถึง {hhmm(ends)} น.</span>}
            {channel.kind === 'agency' && (
              <Input className="w-56" aria-label={`รหัสอ้างอิง ${channel.name}`} aria-required={settings.requireAgencyRef} placeholder={`รหัสอ้างอิง ${channel.name}${settings.requireAgencyRef ? ' *' : ''}`} value={agencyRef} onChange={(e) => setAgencyRef(e.target.value)} />
            )}
            <Input className="min-w-60 flex-1" aria-label="หมายเหตุ" placeholder="หมายเหตุ / ความต้องการพิเศษ" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </header>

        <nav aria-label="ขั้นตอนเลือก" className="flex items-center gap-2">
          {steps.map((s, x) => (
            <div key={s.id} className={`flex items-center gap-2 ${x < steps.length - 1 ? 'flex-1' : ''}`}>
              <button
                type="button"
                aria-current={step === s.id ? 'step' : undefined}
                disabled={s.id !== 'service' && !item.duration}
                onClick={() => show({ key: item.key, step: s.id })}
                className={`flex min-h-10 items-center gap-2 rounded-lg px-1 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 ${step === s.id ? 'text-wood-900' : 'text-ink/60'}`}
              >
                <span className={`grid size-7 place-items-center rounded-full border ${stepDone(s.id) && step !== s.id ? 'border-leaf-600 bg-leaf-600 text-white' : step === s.id ? 'border-primary bg-primary text-primary-foreground' : 'border-wood-200 bg-white'}`}>
                  {stepDone(s.id) && step !== s.id ? <Check className="size-4" aria-label="เลือกแล้ว" /> : x + 1}
                </span>
                {s.label}
              </button>
              {x < steps.length - 1 && <span className="h-px flex-1 bg-wood-200" aria-hidden />}
            </div>
          ))}
        </nav>

        {guests.map((g, x) => (
          <GuestCard
            key={g.key}
            guest={g}
            index={x}
            start={start}
            linked={linkedOf(g)}
            active={{ ...active, step }}
            onFocus={(key, s) => show({ key, step: s })}
            onGuest={(patch) => updateGuest(g.key, () => patch)}
            onItem={updateItem}
            onAddItem={() => addItem(g.key)}
            onRemoveItem={(key) => updateGuest(g.key, (cur) => ({ items: cur.items.filter((i) => i.key !== key) }))}
            onRemove={guests.length > 1 ? () => setGuests((all) => all.filter((o) => o.key !== g.key)) : undefined}
            onNewCustomer={() => setCreating(g.key)}
          />
        ))}

        <button type="button" onClick={addGuest} className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-dashed border-wood-600/50 bg-white px-4 text-left outline-none hover:border-wood-600 focus-visible:ring-3 focus-visible:ring-ring/50">
          <UserPlus className="text-wood-600" aria-hidden />
          <span className="font-medium">เพิ่มลูกค้าอีกคน</span>
        </button>
      </div>

      <footer className="sticky bottom-0 order-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-wood-200 bg-white px-3 py-2.5 lg:col-start-2 lg:row-start-2 lg:px-4 lg:py-3">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <span className="text-sm text-ink/60">ยอดรวม </span>
          <span className="text-2xl font-bold">฿{baht(total)}</span>
          <p role="status" className={`text-sm ${error || (clash && items.every((i) => i.duration)) ? 'text-danger' : 'text-ink/60'}`}>{error || problem}</p>
        </div>
        <Button variant="outline" size="lg" className="flex-1 sm:min-w-32 sm:flex-none" disabled={!!problem || !!paying} onClick={() => submit(false)}>บันทึก</Button>
        <Button size="lg" className="flex-1 sm:min-w-40 sm:flex-none" disabled={!!problem || !!paying} onClick={() => submit(true)}>ชำระเงิน</Button>
      </footer>

      {creating && (
        <CustomerDialog
          prefill={{ nickname: guests.find((g) => g.key === creating)?.name, phone: guests.find((g) => g.key === creating)?.phone }}
          onSaved={(id) => updateGuest(creating, () => ({ customerId: id }))}
          onClose={() => setCreating(null)}
        />
      )}
      {paying && <PaymentModal orderId={paying} onClose={done} />}
      {blocker.state === 'blocked' && (
        <Modal title="ทิ้งใบจองนี้?" onClose={() => blocker.reset()}>
          <p className="px-5 py-4">ข้อมูลที่กรอกไว้ยังไม่ได้บันทึก</p>
          <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
            <Button variant="outline" onClick={() => blocker.reset()}>กรอกต่อ</Button>
            <Button variant="destructive" onClick={() => blocker.proceed()}>ทิ้งใบจอง</Button>
          </footer>
        </Modal>
      )}
    </div>
  )
}
