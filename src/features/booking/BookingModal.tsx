import { Plus, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { samePhone } from '@/lib/customer'
import type { Addon, Customer, ItemAddon } from '@/types'
import { Modal } from '../../components/Modal'
import { baht, DAY_END, DAY_START, hhmm } from '../../lib/format'
import { beds, channels } from '../../mock/data'
import { useStore } from '../../mock/store'

export interface BookingInit {
  date: string
  start: number
  staffId?: string | null
  bedId?: string | null
  /** จองให้ลูกค้าคนนี้ (จากหน้าลูกค้า) */
  customer?: Customer
}

interface GuestDraft {
  name: string
  serviceId: string
  duration: number
  staffId: string | null
  bedId: string | null
  isRequest: boolean
  /** addonId → optionId ที่เลือก (หนึ่งตัวเลือกต่อบริการเสริม) */
  addons: Record<string, string>
  customerId?: string
}

// Radix Select ใช้ค่าว่างไม่ได้ → ใช้ค่านี้แทน "ยังไม่ระบุ"
const NONE = 'none'
const slots = Array.from({ length: (DAY_END - DAY_START) / 15 }, (_, i) => DAY_START + i * 15)

export function BookingModal({ init, onClose }: { init: BookingInit; onClose: () => void }) {
  const { staffOnDate, isFree, addOrder, customers, services, serviceGroups, addons } = useStore()
  const [channelId, setChannelId] = useState('walkin')
  const [agencyRef, setAgencyRef] = useState('')
  const [phone, setPhone] = useState(init.customer?.phone ?? '')
  const [note, setNote] = useState('')
  const [start, setStart] = useState(Math.max(DAY_START, init.start))
  const [guests, setGuests] = useState<GuestDraft[]>([
    { name: init.customer?.nickname ?? '', serviceId: '', duration: 0, staffId: init.staffId ?? null, bedId: init.bedId ?? null, isRequest: !!init.staffId, addons: {}, customerId: init.customer?.id },
  ])

  const channel = channels.find((c) => c.id === channelId)!
  const queue = staffOnDate(init.date)

  // ว่างไหม: เช็กทั้งออเดอร์ที่มีอยู่ และลูกค้าคนอื่นในฟอร์มนี้
  const free = (kind: 'staffId' | 'bedId', id: string, gi: number, g = guests[gi]) =>
    isFree(kind, id, init.date, start, start + (g.duration || 30)) && !guests.some((o, oi) => oi !== gi && o[kind] === id)

  const update = (gi: number, patch: Partial<GuestDraft>) =>
    setGuests((all) =>
      all.map((g, i) => {
        if (i !== gi) return g
        const next = { ...g, ...patch }
        const svc = services.find((s) => s.id === next.serviceId)
        // เลือกบริการแล้วเติมหมอตามคิว + เตียงว่างให้อัตโนมัติ (แก้ได้)
        if (svc && next.staffId === null) next.staffId = queue.find((s) => free('staffId', s.id, gi, next))?.id ?? null
        if (svc && (next.bedId === null || !svc.bedKinds.includes(beds.find((b) => b.id === next.bedId)!.kind)))
          next.bedId = beds.find((b) => svc.bedKinds.includes(b.kind) && free('bedId', b.id, gi, next))?.id ?? null
        return next
      }),
    )

  // บริการเสริมที่ขายพ่วงกับกลุ่มของบริการนี้ได้ (เปิดใช้งานเท่านั้น)
  const addonsFor = (serviceId: string) => {
    const gid = services.find((s) => s.id === serviceId)?.groupId
    return addons.filter((a) => a.active && gid && a.groupIds.includes(gid))
  }
  const picked = (g: GuestDraft): ItemAddon[] =>
    addonsFor(g.serviceId).flatMap((a: Addon) => {
      const o = a.options.find((x) => x.id === g.addons[a.id])
      return o ? [{ id: `ia${a.id}${o.id}`, addonId: a.id, name: o.name === a.name ? a.name : `${a.name} ${o.name}`, price: o.price, commission: o.commission }] : []
    })
  const total = guests.reduce((s, g) => s + (services.find((x) => x.id === g.serviceId)?.variants.find((v) => v.duration === g.duration)?.price ?? 0) + picked(g).reduce((x, a) => x + a.price, 0), 0)
  const valid = guests.every((g) => g.serviceId && g.duration) && (channel.kind !== 'agency' || agencyRef.trim())

  const save = () => {
    // เบอร์ตรงกับลูกค้าเดิม → ผูกออเดอร์กับลูกค้าคนแรกให้อัตโนมัติ
    const known = guests[0].customerId ? undefined : customers.find((c) => samePhone(c.phone, phone))
    addOrder({
      channelId,
      agencyRef: agencyRef || undefined,
      phone: phone || undefined,
      note: note || undefined,
      date: init.date,
      status: 'booked',
      payments: [],
      tip: 0,
      guests: guests.map((g, gi) => {
        const price = services.find((s) => s.id === g.serviceId)!.variants.find((v) => v.duration === g.duration)!.price
        return {
          id: `g${Date.now()}${gi}`,
          name: g.name.trim() || (gi === 0 && known?.nickname) || (channel.kind === 'walkin' ? 'Walk-in' : `ลูกค้า ${gi + 1}`),
          customerId: g.customerId ?? (gi === 0 ? known?.id : undefined),
          items: [{ id: `i${Date.now()}${gi}`, serviceId: g.serviceId, duration: g.duration, price, start, staffId: g.staffId, bedId: g.bedId, isRequest: g.isRequest, addons: picked(g).length ? picked(g) : undefined }],
        }
      }),
    })
    onClose()
  }

  return (
    <Modal title="จองคิว" onClose={onClose} wide>
      <div className="space-y-5 px-5 py-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <FieldSet>
            <FieldLegend variant="label">ช่องทาง</FieldLegend>
            <ToggleGroup type="single" variant="chip" className="flex-wrap" value={channelId} onValueChange={(v) => v && setChannelId(v)}>
              {channels.map((c) => (
                <ToggleGroupItem key={c.id} value={c.id}>{c.name}</ToggleGroupItem>
              ))}
            </ToggleGroup>
          </FieldSet>
          <Field>
            <FieldLabel htmlFor="bk-start">เวลาเริ่ม</FieldLabel>
            <Select value={String(start)} onValueChange={(v) => setStart(Number(v))}>
              <SelectTrigger id="bk-start" className="w-28"><SelectValue /></SelectTrigger>
              <SelectContent>
                {slots.map((m) => <SelectItem key={m} value={String(m)}>{hhmm(m)}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="bk-phone">เบอร์โทร</FieldLabel>
            <Input id="bk-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="ค้นหาลูกค้าเดิมด้วยเบอร์" />
          </Field>
          {channel.kind === 'agency' && (
            <Field>
              <FieldLabel htmlFor="bk-ref">รหัสอ้างอิง {channel.name} <span className="text-danger">*</span></FieldLabel>
              <Input id="bk-ref" value={agencyRef} onChange={(e) => setAgencyRef(e.target.value)} />
            </Field>
          )}
        </div>

        {guests.map((g, gi) => {
          const svc = services.find((s) => s.id === g.serviceId)
          return (
            <section key={gi} className="rounded-xl border border-wood-100 bg-wood-50/50 p-4">
              <div className="mb-3 flex items-center gap-3">
                <h3 className="shrink-0 font-medium">ลูกค้าคนที่ {gi + 1}</h3>
                <Input className="max-w-60" aria-label={`ชื่อลูกค้าคนที่ ${gi + 1}`} placeholder="ชื่อ / ชื่อเล่น" value={g.name} onChange={(e) => update(gi, { name: e.target.value })} />
                {guests.length > 1 && (
                  <Button variant="ghost" size="icon" className="ml-auto text-ink/50 hover:text-danger" aria-label={`ลบลูกค้าคนที่ ${gi + 1}`} onClick={() => setGuests((a) => a.filter((_, i) => i !== gi))}>
                    <Trash2 />
                  </Button>
                )}
              </div>

              <div className="space-y-3">
                <ToggleGroup type="single" variant="chip" className="flex-wrap" aria-label="บริการ" value={g.serviceId} onValueChange={(v) => {
                  const s = services.find((x) => x.id === v)
                  if (s) update(gi, { serviceId: s.id, duration: s.variants[0].duration, addons: {} })
                }}>
                  {services.filter((s) => s.active && serviceGroups.find((x) => x.id === s.groupId)?.active).map((s) => <ToggleGroupItem key={s.id} value={s.id}>{s.name}</ToggleGroupItem>)}
                </ToggleGroup>
                {svc && (
                  <ToggleGroup type="single" variant="chip" className="flex-wrap" aria-label="ระยะเวลา" value={String(g.duration)} onValueChange={(v) => v && update(gi, { duration: Number(v) })}>
                    {svc.variants.map((v) => (
                      <ToggleGroupItem key={v.duration} value={String(v.duration)}>{v.duration} นาที ฿{baht(v.price)}</ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                )}

                {svc && addonsFor(svc.id).map((a) => (
                  <FieldSet key={a.id}>
                    <FieldLegend variant="label">{a.name} (ไม่บังคับ)</FieldLegend>
                    <ToggleGroup type="single" variant="chip" className="flex-wrap" aria-label={a.name} value={g.addons[a.id] ?? ''} onValueChange={(v) => update(gi, { addons: { ...g.addons, [a.id]: v } })}>
                      {a.options.map((o) => <ToggleGroupItem key={o.id} value={o.id}>{o.name} +฿{baht(o.price)}</ToggleGroupItem>)}
                    </ToggleGroup>
                  </FieldSet>
                ))}

                <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
                  <Field>
                    <FieldLabel htmlFor={`bk-staff-${gi}`}>หมอ (เรียงตามคิว)</FieldLabel>
                    <Select value={g.staffId ?? NONE} onValueChange={(v) => update(gi, { staffId: v === NONE ? null : v, isRequest: false })}>
                      <SelectTrigger id={`bk-staff-${gi}`} className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>ยังไม่ระบุหมอ</SelectItem>
                        {queue.map((s) => {
                          const ok = free('staffId', s.id, gi)
                          return (
                            <SelectItem key={s.id} value={s.id} disabled={!ok && s.id !== g.staffId}>
                              {s.queuePos ? `คิว ${s.queuePos} ` : ''}{s.nickname}{ok ? '' : ' (ไม่ว่าง)'}
                            </SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Toggle variant="chip" pressed={g.isRequest} disabled={!g.staffId} onPressedChange={(v) => update(gi, { isRequest: v })}>
                    <Star className={g.isRequest ? 'fill-honey-500 text-honey-500' : ''} /> ลูกค้าขอ
                  </Toggle>
                  <Field>
                    <FieldLabel htmlFor={`bk-bed-${gi}`}>เตียง / เก้าอี้</FieldLabel>
                    <Select value={g.bedId ?? NONE} onValueChange={(v) => update(gi, { bedId: v === NONE ? null : v })}>
                      <SelectTrigger id={`bk-bed-${gi}`} className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>ยังไม่ระบุเตียง</SelectItem>
                        {beds
                          .filter((b) => !svc || svc.bedKinds.includes(b.kind))
                          .map((b) => {
                            const ok = free('bedId', b.id, gi)
                            return (
                              <SelectItem key={b.id} value={b.id} disabled={!ok && b.id !== g.bedId}>
                                {b.name} {b.room}{ok ? '' : ' (ไม่ว่าง)'}
                              </SelectItem>
                            )
                          })}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </div>
            </section>
          )
        })}

        <Button variant="outline" onClick={() => setGuests((a) => [...a, { name: '', serviceId: '', duration: 0, staffId: null, bedId: null, isRequest: false, addons: {} }])}>
          <Plus /> เพิ่มลูกค้าอีกคน
        </Button>

        <Field>
          <FieldLabel htmlFor="bk-note">หมายเหตุ / ความต้องการพิเศษ</FieldLabel>
          <Input id="bk-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>

      <footer className="flex items-center gap-3 border-t border-wood-100 px-5 py-3.5">
        <div className="mr-auto">
          <span className="text-sm text-ink/60">ยอดรวม </span>
          <span className="text-lg font-semibold">฿{baht(total)}</span>
        </div>
        <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
        <Button disabled={!valid} onClick={save}>บันทึกการจอง</Button>
      </footer>
    </Modal>
  )
}
