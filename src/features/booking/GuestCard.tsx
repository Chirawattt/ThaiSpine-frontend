import { BedDouble, Plus, Star, Trash2, UserPlus, UserRound, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Toggle } from '@/components/ui/toggle'
import { StaffAvatar } from '@/components/StaffAvatar'
import { addonsFor, toItemAddons } from '@/lib/addon'
import { itemStarts, type GuestDraft, type ItemDraft } from '@/lib/booking'
import { genderLabel } from '@/lib/customer'
import { baht, hhmm } from '@/lib/format'
import { placeOf } from '@/lib/room'
import { useStore } from '@/mock/store'
import type { Customer } from '@/types'

export type Step = 'service' | 'staff' | 'bed'

const slot = 'flex min-h-20 min-w-0 flex-col justify-center gap-1 rounded-lg border px-3 py-2'
const main = 'flex w-full min-w-0 items-center gap-2 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
const clear = 'grid size-8 shrink-0 place-items-center rounded-md text-ink/50 hover:text-danger outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

export function GuestCard({ guest, index, start, linked, active, onFocus, onGuest, onItem, onAddItem, onRemoveItem, onRemove, onNewCustomer }: {
  guest: GuestDraft
  index: number
  start: number
  /** ลูกค้าเดิมที่ผูกกับคนนี้ (เลือกเอง หรือเบอร์ตรง) */
  linked?: Customer
  /** บริการ + ขั้นที่ฝั่งเลือกกำลังทำอยู่ */
  active: { key: string; step: Step }
  onFocus: (key: string, step: Step) => void
  onGuest: (patch: Partial<GuestDraft>) => void
  onItem: (key: string, patch: Partial<ItemDraft>) => void
  onAddItem: () => void
  onRemoveItem: (key: string) => void
  onRemove?: () => void
  onNewCustomer: () => void
}) {
  const { services, addons, staff, beds, rooms, floors } = useStore()
  const starts = itemStarts(start, guest.items)
  const no = index + 1
  const mine = guest.items.some((i) => i.key === active.key)
  const look = (key: string, step: Step, filled: boolean) =>
    `${slot} ${active.key === key && active.step === step ? 'border-primary bg-wood-50 ring-1 ring-primary' : filled ? 'border-wood-200 bg-white' : 'border-dashed border-wood-600/50 bg-white'}`

  return (
    <section aria-label={`ลูกค้าคนที่ ${no}`} className={`rounded-xl border bg-white p-3 ${mine ? 'border-wood-600' : 'border-wood-200'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="grid size-8 place-items-center rounded-lg bg-wood-800 text-sm font-semibold text-white"><span className="sr-only">ลูกค้าคนที่ </span>{no}</h3>
        <Input className="w-40" inputMode="tel" aria-label={`เบอร์โทรลูกค้าคนที่ ${no}`} placeholder="เบอร์โทร" value={guest.phone} onChange={(e) => onGuest({ phone: e.target.value })} />
        <Input className="w-44" aria-label={`ชื่อลูกค้าคนที่ ${no}`} placeholder={linked?.nickname ?? 'ชื่อ / ชื่อเล่น'} value={guest.name} onChange={(e) => onGuest({ name: e.target.value })} />
        {linked ? (
          <span className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-leaf-100 pr-1 pl-2.5 text-sm">
            <UserRound className="size-4 text-leaf-600" aria-hidden />
            {[linked.nickname, linked.gender && genderLabel[linked.gender], linked.ageRange, linked.nationality].filter(Boolean).join(' · ')}
            <button type="button" className={clear} aria-label={`ยกเลิกการผูกลูกค้าคนที่ ${no}`} onClick={() => onGuest({ customerId: undefined, phone: '' })}><X className="size-4" /></button>
          </span>
        ) : (
          <Button variant="outline" size="icon" aria-label={`สร้างลูกค้าใหม่สำหรับคนที่ ${no}`} title="สร้างลูกค้าใหม่" onClick={onNewCustomer}><UserPlus /></Button>
        )}
        {onRemove && (
          <Button variant="ghost" size="icon" className="ml-auto text-ink/50 hover:text-danger" aria-label={`ลบลูกค้าคนที่ ${no}`} onClick={onRemove}><Trash2 /></Button>
        )}
      </div>

      <ol className="mt-3 space-y-2">
        {guest.items.map((i, n) => {
          const svc = services.find((s) => s.id === i.serviceId)
          const price = (svc?.variants.find((v) => v.duration === i.duration)?.price ?? 0)
          const extra = svc ? toItemAddons(addonsFor(addons, services, svc.id), i.addons) : []
          const who = staff.find((s) => s.id === i.staffId)
          const bed = beds.find((b) => b.id === i.bedId)
          const what = `บริการที่ ${n + 1} ของลูกค้าคนที่ ${no}`
          return (
            <li key={i.key} className="flex items-stretch gap-1">
              <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-3">
                <div className={look(i.key, 'service', !!svc)}>
                  <button type="button" className={main} aria-label={`เลือก${what}`} onClick={() => onFocus(i.key, 'service')}>
                    {svc ? (
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{svc.name}{extra.length > 0 && ` + ${extra.map((a) => a.name).join(', ')}`}</span>
                        <span className="block text-sm text-ink/60">{hhmm(starts[n])}–{hhmm(starts[n] + i.duration)} ({i.duration} นาที)</span>
                        <span className="block text-sm">฿{baht(price + extra.reduce((s, a) => s + a.price, 0))}</span>
                      </span>
                    ) : <span className="mx-auto text-ink/60">เลือกบริการ</span>}
                  </button>
                </div>

                <div className={look(i.key, 'staff', !!who)}>
                  <div className="flex items-center gap-1">
                    <button type="button" className={main} aria-label={`เลือกหมอนวด ${what}`} onClick={() => onFocus(i.key, 'staff')}>
                      {who ? (
                        <>
                          <StaffAvatar name={who.nickname} photo={who.photo} />
                          <span className="truncate font-medium">{who.nickname}</span>
                        </>
                      ) : <span className="mx-auto flex items-center gap-1.5 text-ink/60"><UserRound className="size-4" aria-hidden /> หมอนวด</span>}
                    </button>
                    {who && <button type="button" className={clear} aria-label={`เอาหมอนวดออกจาก${what}`} onClick={() => onItem(i.key, { staffId: null, isRequest: false })}><X className="size-4" /></button>}
                  </div>
                  {who && (
                    <Toggle variant="chip" size="sm" className="w-fit" pressed={i.isRequest} onPressedChange={(v) => onItem(i.key, { isRequest: v })}>
                      <Star className={i.isRequest ? 'fill-honey-500 text-honey-500' : ''} /> รีเควส
                    </Toggle>
                  )}
                </div>

                <div className={look(i.key, 'bed', !!bed)}>
                  <div className="flex items-center gap-1">
                    <button type="button" className={main} aria-label={`เลือกเตียง ${what}`} onClick={() => onFocus(i.key, 'bed')}>
                      {bed ? (
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{bed.name}</span>
                          <span className="block truncate text-sm text-ink/60">{placeOf(bed, rooms, floors)}</span>
                        </span>
                      ) : <span className="mx-auto flex items-center gap-1.5 text-ink/60"><BedDouble className="size-4" aria-hidden /> เตียง</span>}
                    </button>
                    {bed && <button type="button" className={clear} aria-label={`เอาเตียงออกจาก${what}`} onClick={() => onItem(i.key, { bedId: null })}><X className="size-4" /></button>}
                  </div>
                </div>
              </div>
              {guest.items.length > 1 && (
                <Button variant="ghost" size="icon" className="self-center text-ink/50 hover:text-danger" aria-label={`ลบ${what}`} onClick={() => onRemoveItem(i.key)}><Trash2 /></Button>
              )}
            </li>
          )
        })}
      </ol>

      <Button variant="link" className="mt-1 w-full text-wood-800" onClick={onAddItem}><Plus /> เพิ่มบริการ</Button>
    </section>
  )
}
