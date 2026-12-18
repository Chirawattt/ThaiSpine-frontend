import { Search } from 'lucide-react'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { StaffAvatar } from '@/components/StaffAvatar'
import { addonsFor, type AddonSelection } from '@/lib/addon'
import { nextFree, overlaps, type ItemDraft, type Resource, type Span } from '@/lib/booking'
import { genderLabel } from '@/lib/customer'
import { baht, DAY_END, hhmm, todayISO } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { Staff } from '@/types'
import { AddonPicker } from './AddonPicker'

const ALL = 'all'
const row = 'flex min-h-14 w-full items-center gap-3 rounded-lg border bg-white px-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50'
const rowState = (on: boolean) => (on ? 'border-primary bg-wood-50' : 'border-wood-200 hover:border-wood-600')
const heading = 'mt-1 text-sm font-medium text-ink/60'

export function SearchBox({ value, onChange, label, onEnter }: { value: string; onChange: (v: string) => void; label: string; onEnter?: () => void }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
      <Input className="pl-9" type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onEnter?.()} />
    </div>
  )
}

export function ServicePicker({ item, onPick, onAddons }: { item: ItemDraft; onPick: (serviceId: string, duration: number) => void; onAddons: (v: AddonSelection) => void }) {
  const { services, serviceGroups, addons } = useStore()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState(ALL)
  const groups = serviceGroups.filter((g) => g.active)
  const list = services.filter((s) => s.active && groups.some((g) => g.id === s.groupId) && (group === ALL || s.groupId === group) && `${s.name} ${s.nameEn}`.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <SearchBox value={q} onChange={setQ} label="ค้นหาบริการ" />
        <Select value={group} onValueChange={setGroup}>
          <SelectTrigger className="w-28 sm:w-36" aria-label="กลุ่มบริการ"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>ทุกกลุ่ม</SelectItem>
            {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {!list.length && <p className="py-6 text-center text-sm text-ink/60">ไม่พบบริการที่ค้นหา</p>}
      {groups.map((g) => {
        const inGroup = list.filter((s) => s.groupId === g.id)
        if (!inGroup.length) return null
        return (
          <section key={g.id} className="space-y-1.5">
            <h3 className={heading}>{g.name}</h3>
            <ul className="divide-y divide-wood-100 overflow-hidden rounded-xl border border-wood-200 bg-white">
              {inGroup.map((s) => {
                const on = s.id === item.serviceId
                return (
                  <li key={s.id} className={`space-y-2 px-3 py-2.5 ${on ? 'bg-wood-100/60' : ''}`}>
                    <p className="font-medium">{s.name}</p>
                    <div className="grid w-fit max-w-full auto-cols-[minmax(0,6rem)] grid-flow-col divide-x divide-wood-200 overflow-hidden rounded-lg border border-wood-200 bg-white">
                      {s.variants.map((v) => {
                        const picked = on && v.duration === item.duration
                        return (
                          <button
                            key={v.duration}
                            type="button"
                            aria-pressed={picked}
                            aria-label={`${s.name} ${v.duration} นาที ${baht(v.price)} บาท`}
                            onClick={() => onPick(s.id, v.duration)}
                            className={`py-1 text-center leading-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset ${picked ? 'bg-primary text-primary-foreground' : 'hover:bg-wood-50'}`}
                          >
                            <span className="block text-sm font-medium">{v.duration} นาที</span>
                            <span className={`block text-xs ${picked ? '' : 'text-ink/60'}`}>฿{baht(v.price)}</span>
                          </button>
                        )
                      })}
                    </div>
                    {on && <AddonPicker list={addonsFor(addons, services, s.id)} value={item.addons} onChange={onAddons} />}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

interface SlotProps {
  item: ItemDraft
  /** ช่วงเวลาของบริการนี้ */
  from: number
  spans: (kind: Resource, id: string) => Span[]
  onPick: (id: string | null) => void
}

/** null = ว่าง, ไม่งั้นบอกว่าว่างอีกทีเมื่อไร */
function busyText(spans: Span[], from: number, duration: number) {
  if (!overlaps(spans, from, from + duration)) return null
  const t = nextFree(spans, from, duration)
  return t + duration > DAY_END ? 'คิวเต็มแล้ว' : `ว่าง ${hhmm(t)} น.`
}

export function StaffPicker({ item, date, from, spans, onPick }: SlotProps & { date: string }) {
  const { staff, staffOnDate, staffFor } = useStore()
  const [q, setQ] = useState('')
  const [gender, setGender] = useState('')
  const match = (s: Staff) => s.nickname.toLowerCase().includes(q.trim().toLowerCase()) && (!gender || s.gender === gender)
  // เลขคิวและ "เข้างาน" เป็นของวันนี้เท่านั้น วันอื่นดูจากตารางทำงาน
  const isToday = date === todayISO()
  const onDate = new Set(staffOnDate(date).map((s) => s.id))
  const here = staffFor(date, item.serviceId, item.staffId).filter(match)
  const away = staff.filter((s) => s.active && !onDate.has(s.id) && match(s))

  return (
    <div className="space-y-2">
      <SearchBox value={q} onChange={setQ} label="ค้นหาหมอนวด" />
      <ToggleGroup type="single" variant="chip" className="flex-wrap" aria-label="เพศหมอนวด" value={gender} onValueChange={setGender}>
        {Object.entries(genderLabel).map(([k, label]) => <ToggleGroupItem key={k} value={k}>{label}</ToggleGroupItem>)}
      </ToggleGroup>
      <h3 className={heading}>{isToday ? 'เข้างาน' : 'ทำงานวันนั้น'}</h3>
      {!here.length && <p className="text-sm text-ink/60">ไม่มีหมอนวดที่ทำบริการนี้ได้</p>}
      {here.map((s) => {
        const on = s.id === item.staffId
        const busy = busyText(spans('staffId', s.id), from, item.duration)
        return (
          <button key={s.id} type="button" aria-pressed={on} disabled={!!busy && !on} onClick={() => onPick(s.id)} className={`${row} ${rowState(on)}`}>
            <StaffAvatar name={s.nickname} photo={s.photo} queuePos={isToday ? s.queuePos : null} className={`ring-2 ring-offset-1 ${busy ? 'ring-danger' : 'ring-leaf-600'}`} />
            <span className="min-w-0 flex-1 truncate font-medium">{s.nickname}</span>
            <span className={`text-sm ${busy ? 'text-danger' : 'text-leaf-600'}`}>{busy ?? 'ว่าง'}</span>
          </button>
        )
      })}
      {away.length > 0 && <h3 className={heading}>{isToday ? 'ยังไม่เข้างาน' : 'ไม่ได้ทำงานวันนั้น'}</h3>}
      {away.map((s) => (
        <button key={s.id} type="button" disabled className={`${row} border-wood-200`}>
          <StaffAvatar name={s.nickname} photo={s.photo} />
          <span className="truncate">{s.nickname}</span>
        </button>
      ))}
    </div>
  )
}

export function BedPicker({ item, from, spans, onPick }: SlotProps) {
  const { bedsFor, rooms, floors } = useStore()
  const list = bedsFor(item.serviceId, item.bedId)

  return (
    <div className="space-y-2">
      {!list.length && <p className="text-sm text-ink/60">ไม่มีเตียงที่รองรับบริการนี้</p>}
      {rooms.map((r) => {
        const inRoom = list.filter((b) => b.roomId === r.id)
        if (!inRoom.length) return null
        return (
          <section key={r.id} className="space-y-2">
            <h3 className="mt-1 flex items-center gap-2 text-sm font-semibold">
              {r.color && <span className="size-2.5 rounded-full" style={{ background: r.color }} aria-hidden />}
              {r.name}
              <span className="font-normal text-ink/60">{floors.find((f) => f.id === r.floorId)?.name}</span>
            </h3>
            {inRoom.map((b) => {
              const on = b.id === item.bedId
              const busy = busyText(spans('bedId', b.id), from, item.duration)
              return (
                <button key={b.id} type="button" aria-pressed={on} disabled={!!busy && !on} onClick={() => onPick(b.id)} className={`${row} ${rowState(on)}`}>
                  <span className="flex-1 font-medium">{b.name}</span>
                  {busy && <span className="text-sm text-danger">{busy}</span>}
                </button>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
