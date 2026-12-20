import { ArrowDown, ArrowUp, ChevronDown, MoreHorizontal, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { baht } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { Service, ServiceGroup } from '@/types'
import { ServiceSheet } from './ServiceSheet'

type Del = { kind: 'service'; item: Service; error?: string } | { kind: 'group'; item: ServiceGroup; error?: string }

const kindText = (s: Service) => s.bedKinds.map((k) => (k === 'bed' ? 'เตียง' : 'เก้าอี้')).join(' · ')

export function ServicesPage({ lead }: { lead: ReactNode }) {
  const { services, serviceGroups, saveService, deleteService, moveService, saveGroup, deleteGroup, moveGroup } = useStore()
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const [sheet, setSheet] = useState<{ service?: Service; groupId?: string } | null>(null)
  const [groupDlg, setGroupDlg] = useState<{ group?: ServiceGroup } | null>(null)
  const [del, setDel] = useState<Del | null>(null)

  // คอลัมน์ระยะเวลา = ทุกช่วงที่มีในแคตตาล็อก เรียงน้อย → มาก ให้ราคาตรงคอลัมน์เดียวกันทุกแถว
  const durations = [...new Set(services.flatMap((s) => s.variants.map((v) => v.duration)))].sort((a, b) => a - b)
  const cols = `minmax(12rem,1fr) repeat(${durations.length}, minmax(3.75rem,4.5rem)) 2.5rem`
  const needle = q.trim().toLowerCase()
  const match = (s: Service) => !needle || `${s.name} ${s.short} ${s.nameEn}`.toLowerCase().includes(needle)
  const searching = !!needle

  const report = async (saving: Promise<string | null>) => {
    const err = await saving
    if (err) toast.error(err)
  }
  const toggleActive = async (s: Service) => {
    const err = await saveService({ ...s, active: !s.active })
    if (err) return toast.error(err)
    toast.success(s.active ? `ปิดใช้งาน ${s.name} แล้ว` : `เปิดใช้งาน ${s.name} แล้ว`)
  }
  const confirmDelete = async () => {
    if (!del) return
    const err = await (del.kind === 'service' ? deleteService(del.item.id) : deleteGroup(del.item.id))
    if (err) return setDel({ ...del, error: err })
    toast.success(del.kind === 'service' ? 'ลบบริการแล้ว' : 'ลบกลุ่มแล้ว')
    setDel(null)
  }

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {lead}
        <div className="ml-auto flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
          <Input className="w-56 pl-9" aria-label="ค้นหาบริการ" placeholder="ค้นหาบริการ" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button><Plus /> สร้าง <ChevronDown /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={() => setSheet({})} disabled={!serviceGroups.length}>บริการ</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setGroupDlg({})}>กลุ่มบริการ</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </header>

      <div className="space-y-4">
        {!serviceGroups.length && <p className="text-ink/70">ยังไม่มีกลุ่มบริการ กด “สร้าง” แล้วเลือกกลุ่มบริการเพื่อเริ่มต้น</p>}
        {serviceGroups.map((g, gi) => {
          const all = services.filter((s) => s.groupId === g.id)
          const list = all.filter(match)
          if (searching && !list.length) return null
          const open = searching || !closed[g.id]
          return (
            <section key={g.id} aria-label={g.name} className="rounded-xl border border-wood-100 bg-white">
              <div className="flex items-center gap-2 px-3 py-2">
                <button
                  type="button"
                  className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-1 text-left hover:bg-wood-50"
                  aria-expanded={open}
                  onClick={() => setClosed((c) => ({ ...c, [g.id]: open }))}
                >
                  <ChevronDown className={`size-4 shrink-0 text-ink/60 transition-transform duration-150 ${open ? '' : '-rotate-90'}`} aria-hidden />
                  <span className="truncate text-lg font-semibold">{g.name}</span>
                  <span className="shrink-0 text-sm text-ink/70">({all.length} บริการ)</span>
                  {!g.active && <span className="shrink-0 rounded-full bg-wood-100 px-2 py-0.5 text-xs text-ink/70">ปิดใช้งาน</span>}
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`เมนูกลุ่ม ${g.name}`}><MoreHorizontal /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onSelect={() => setSheet({ groupId: g.id })}><Plus /> เพิ่มบริการในกลุ่ม</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setGroupDlg({ group: g })}><Pencil /> แก้ไขกลุ่ม</DropdownMenuItem>
                    <DropdownMenuItem disabled={searching || gi === 0} onSelect={() => report(moveGroup(g.id, -1))}><ArrowUp /> เลื่อนขึ้น</DropdownMenuItem>
                    <DropdownMenuItem disabled={searching || gi === serviceGroups.length - 1} onSelect={() => report(moveGroup(g.id, 1))}><ArrowDown /> เลื่อนลง</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDel({ kind: 'group', item: g })}><Trash2 /> ลบกลุ่ม</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {open && (
                <div className="overflow-x-auto border-t border-wood-100">
                  {!all.length ? (
                    <div className="flex items-center gap-3 px-4 py-4 text-ink/70">
                      ยังไม่มีบริการในกลุ่มนี้
                      <Button variant="outline" size="sm" onClick={() => setSheet({ groupId: g.id })}><Plus /> เพิ่มบริการ</Button>
                    </div>
                  ) : (
                    <div className="min-w-max">
                      <div className="grid items-center gap-x-2 px-4 py-1.5 text-sm text-ink/70" style={{ gridTemplateColumns: cols }} aria-hidden>
                        <span>บริการ</span>
                        {durations.map((d) => <span key={d} className="text-right">{d} นาที</span>)}
                        <span />
                      </div>
                      {list.map((s, si) => (
                        <div key={s.id} className={`grid items-center gap-x-2 border-t border-wood-100 px-4 py-2 ${s.active ? '' : 'bg-wood-50/60'}`} style={{ gridTemplateColumns: cols }}>
                          <div className={`min-w-0 ${s.active ? '' : 'text-ink/60'}`}>
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium">{s.name}</span>
                              {!s.active && <span className="shrink-0 rounded-full bg-wood-100 px-2 py-0.5 text-xs text-ink/70">ปิดใช้งาน</span>}
                            </div>
                            <div className="truncate text-sm text-ink/70">{kindText(s)}</div>
                          </div>
                          {durations.map((d) => {
                            const v = s.variants.find((x) => x.duration === d)
                            return (
                              <span key={d} className={`text-right tabular-nums ${s.active ? '' : 'text-ink/60'}`}>
                                {v ? baht(v.price) : <span className="text-ink/40" aria-label="ไม่มี">–</span>}
                              </span>
                            )
                          })}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label={`เมนู ${s.name}`}><MoreHorizontal /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onSelect={() => setSheet({ service: s })}><Pencil /> แก้ไข</DropdownMenuItem>
                              <DropdownMenuItem disabled={searching || si === 0} onSelect={() => report(moveService(s.id, -1))}><ArrowUp /> เลื่อนขึ้น</DropdownMenuItem>
                              <DropdownMenuItem disabled={searching || si === list.length - 1} onSelect={() => report(moveService(s.id, 1))}><ArrowDown /> เลื่อนลง</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => toggleActive(s)}><Power /> {s.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => setDel({ kind: 'service', item: s })}><Trash2 /> ลบ</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )
        })}
        {searching && !services.some(match) && <p className="text-ink/70">ไม่พบบริการที่ตรงกับ “{q}”</p>}
      </div>

      {sheet && <ServiceSheet key={sheet.service?.id ?? `new-${sheet.groupId ?? ''}`} service={sheet.service} groupId={sheet.groupId} onClose={() => setSheet(null)} />}
      {groupDlg && <GroupDialog key={groupDlg.group?.id ?? 'new'} group={groupDlg.group} onClose={() => setGroupDlg(null)} save={saveGroup} />}

      {del && (
        <Modal title={del.kind === 'service' ? `ลบ ${del.item.name}?` : `ลบกลุ่ม ${del.item.name}?`} onClose={() => setDel(null)}>
          <div className="space-y-3 px-5 py-4">
            {del.error ? (
              <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{del.error}</p>
            ) : (
              <p>{del.kind === 'service' ? 'บริการนี้จะหายจากรายการ ลบแล้วเอากลับไม่ได้' : 'กลุ่มนี้จะหายจากรายการ ลบแล้วเอากลับไม่ได้'}</p>
            )}
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setDel(null)}>{del.error ? 'ปิด' : 'ยกเลิก'}</Button>
              {del.error && del.kind === 'service' && del.item.active && (
                <Button onClick={() => { toggleActive(del.item); setDel(null) }}>ปิดใช้งานแทน</Button>
              )}
              {!del.error && <Button variant="destructive" onClick={confirmDelete}>ลบ</Button>}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

function GroupDialog({ group, onClose, save }: { group?: ServiceGroup; onClose: () => void; save: (g: ServiceGroup) => Promise<string | null> }) {
  const [name, setName] = useState(group?.name ?? '')
  const [active, setActive] = useState(group?.active ?? true)
  const [error, setError] = useState('')
  return (
    <Modal title={group ? 'แก้ไขกลุ่มบริการ' : 'สร้างกลุ่มบริการ'} onClose={onClose}>
      <form
        className="space-y-4 px-5 py-4"
        onSubmit={async (e) => {
          e.preventDefault()
          const err = await save({ id: group?.id ?? `sg${Date.now()}`, name: name.trim(), active })
          if (err) return setError(err)
          toast.success(group ? 'บันทึกกลุ่มแล้ว' : 'สร้างกลุ่มแล้ว')
          onClose()
        }}
      >
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="sg-name">ชื่อกลุ่มบริการ <span className="text-danger">*</span></FieldLabel>
          <Input id="sg-name" autoFocus maxLength={20} value={name} onChange={(e) => { setName(e.target.value); setError('') }} aria-invalid={!!error} aria-describedby="sg-name-err" />
          {error && <FieldError id="sg-name-err">{error}</FieldError>}
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">เปิดใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิดแล้วบริการในกลุ่มนี้จะไม่โผล่ตอนจอง</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} aria-label="เปิดใช้งานกลุ่ม" />
        </label>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">บันทึก</Button>
        </div>
      </form>
    </Modal>
  )
}
