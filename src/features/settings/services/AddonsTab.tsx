import { MoreHorizontal, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { baht, toSatang } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { Addon } from '@/types'
import { ConfirmDelete } from './ConfirmDelete'

export function AddonsTab({ lead }: { lead: ReactNode }) {
  const { addons, serviceGroups, saveAddon, deleteAddon } = useStore()
  const [q, setQ] = useState('')
  const [dlg, setDlg] = useState<{ addon?: Addon } | null>(null)
  const [del, setDel] = useState<Addon | null>(null)
  const needle = q.trim().toLowerCase()
  const list = addons.filter((a) => !needle || `${a.name} ${a.options.map((o) => o.name).join(' ')}`.toLowerCase().includes(needle))

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {lead}
        <div className="ml-auto flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
          <Input className="w-56 pl-9" aria-label="ค้นหาบริการเสริม" placeholder="ค้นหาบริการเสริม" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button onClick={() => setDlg({})}><Plus /> สร้างบริการเสริม</Button>
        </div>
      </header>

      <div className="space-y-3">
        {!addons.length && <p className="text-ink/70">ยังไม่มีบริการเสริม กด “สร้างบริการเสริม” เพื่อเริ่มต้น</p>}
        {needle && !list.length && addons.length > 0 && <p className="text-ink/70">ไม่พบบริการเสริมที่ตรงกับ “{q}”</p>}
        {list.map((a) => (
          <section key={a.id} aria-label={a.name} className={`rounded-xl border border-wood-100 bg-white px-4 py-3 ${a.active ? '' : 'bg-wood-50/60 text-ink/60'}`}>
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-semibold">{a.name}</h2>
              {!a.active && <span className="shrink-0 rounded-full bg-wood-100 px-2 py-0.5 text-xs text-ink/70">ปิดใช้งาน</span>}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="ml-auto" aria-label={`เมนู ${a.name}`}><MoreHorizontal /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onSelect={() => setDlg({ addon: a })}><Pencil /> แก้ไข</DropdownMenuItem>
                  <DropdownMenuItem onSelect={async () => { const err = await saveAddon({ ...a, active: !a.active }); if (err) toast.error(err); else toast.success(a.active ? `ปิดใช้งาน ${a.name} แล้ว` : `เปิดใช้งาน ${a.name} แล้ว`) }}><Power /> {a.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setDel(a)}><Trash2 /> ลบ</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <p className="text-sm text-ink/70">ใช้กับกลุ่ม: {a.groupIds.map((id) => serviceGroups.find((g) => g.id === id)?.name).filter(Boolean).join(', ') || 'ยังไม่เลือกกลุ่ม'}</p>
            <ul className="mt-2 divide-y divide-wood-100 rounded-lg border border-wood-100">
              {a.options.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 px-3 py-1.5">
                  <span className="truncate">{o.name}</span>
                  <span className="shrink-0 tabular-nums">฿{baht(o.price)}{o.commission > 0 && <span className="ml-2 text-sm text-ink/70">ค่ามือ +{baht(o.commission)}</span>}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {dlg && <AddonDialog key={dlg.addon?.id ?? 'new'} addon={dlg.addon} onClose={() => setDlg(null)} />}
      {del && <ConfirmDelete title={`ลบ ${del.name}?`} onConfirm={() => deleteAddon(del.id)} onClose={() => setDel(null)} />}
    </div>
  )
}

interface Opt {
  id: string
  name: string
  price: string
  commission: string
}

function AddonDialog({ addon, onClose }: { addon?: Addon; onClose: () => void }) {
  const { serviceGroups, saveAddon } = useStore()
  const [name, setName] = useState(addon?.name ?? '')
  const [groups, setGroups] = useState(addon?.groupIds ?? [])
  const [active, setActive] = useState(addon?.active ?? true)
  const [opts, setOpts] = useState<Opt[]>(() => addon?.options.map((o) => ({ id: o.id, name: o.name, price: String(o.price / 100), commission: String(o.commission / 100) })) ?? [{ id: `ao${Date.now()}`, name: '', price: '', commission: '' }])
  const [tried, setTried] = useState(false)
  const setOpt = (i: number, patch: Partial<Opt>) => setOpts((all) => all.map((o, j) => (j === i ? { ...o, ...patch } : o)))

  const e = {
    name: name.trim() ? '' : 'ใส่ชื่อบริการเสริม',
    groups: groups.length ? '' : 'เลือกอย่างน้อย 1 กลุ่ม ไม่งั้นไม่มีบริการไหนขายพ่วงได้',
    opts: opts.map((o) => (!o.name.trim() ? 'ใส่ชื่อตัวเลือก' : toSatang(o.price) < 0 || (o.price.trim() && !(toSatang(o.price) >= 0)) ? 'ใส่ราคาตั้งแต่ 0 ขึ้นไป' : toSatang(o.commission) < 0 ? 'ใส่ค่ามือตั้งแต่ 0 ขึ้นไป' : '')),
  }
  const invalid = !!(e.name || e.groups || e.opts.some(Boolean))
  const show = (m: string) => tried && m
  const save = async () => {
    setTried(true)
    if (invalid) return
    const err = await saveAddon({
      id: addon?.id ?? `ad${Date.now()}`,
      name: name.trim(),
      groupIds: groups,
      active,
      options: opts.map((o) => ({ id: o.id, name: o.name.trim(), price: toSatang(o.price), commission: toSatang(o.commission) })),
    })
    if (err) return void toast.error(err)
    toast.success(addon ? 'บันทึกบริการเสริมแล้ว' : 'สร้างบริการเสริมแล้ว')
    onClose()
  }

  return (
    <Modal title={addon ? `แก้ไข ${addon.name}` : 'สร้างบริการเสริม'} onClose={onClose} wide>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        <Field data-invalid={!!show(e.name)}>
          <FieldLabel htmlFor="ad-name">ชื่อบริการเสริม <span className="text-danger">*</span></FieldLabel>
          <Input id="ad-name" autoFocus value={name} onChange={(ev) => setName(ev.target.value)} aria-invalid={!!show(e.name)} />
          {show(e.name) && <FieldError>{e.name}</FieldError>}
        </Field>
        <FieldSet>
          <FieldLegend variant="label">ขายพ่วงกับกลุ่มบริการ <span className="text-danger">*</span></FieldLegend>
          <ToggleGroup type="multiple" variant="chip" className="flex-wrap" value={groups} onValueChange={setGroups} aria-label="กลุ่มบริการ">
            {serviceGroups.map((g) => <ToggleGroupItem key={g.id} value={g.id}>{g.name}</ToggleGroupItem>)}
          </ToggleGroup>
          {show(e.groups) && <FieldError>{e.groups}</FieldError>}
        </FieldSet>
        <FieldSet>
          <FieldLegend variant="label">ตัวเลือก <span className="text-danger">*</span></FieldLegend>
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_6rem_6rem_2.5rem] gap-2 text-sm text-ink/70" aria-hidden>
              <span>ชื่อ</span><span>ราคา (บาท)</span><span>ค่ามือ (บาท)</span><span />
            </div>
            {opts.map((o, i) => (
              <div key={o.id}>
                <div className="grid grid-cols-[1fr_6rem_6rem_2.5rem] items-center gap-2">
                  <Input aria-label={`ตัวเลือกที่ ${i + 1} ชื่อ`} value={o.name} onChange={(ev) => setOpt(i, { name: ev.target.value })} aria-invalid={!!show(e.opts[i])} />
                  <Input aria-label={`ตัวเลือกที่ ${i + 1} ราคา`} inputMode="decimal" placeholder="0" value={o.price} onChange={(ev) => setOpt(i, { price: ev.target.value })} />
                  <Input aria-label={`ตัวเลือกที่ ${i + 1} ค่ามือ`} inputMode="decimal" placeholder="0" value={o.commission} onChange={(ev) => setOpt(i, { commission: ev.target.value })} />
                  <Button type="button" variant="ghost" size="icon" className="text-ink/50 hover:text-danger" aria-label={`ลบตัวเลือกที่ ${i + 1}`} disabled={opts.length === 1} onClick={() => setOpts((all) => all.filter((_, j) => j !== i))}><Trash2 /></Button>
                </div>
                {show(e.opts[i]) && <FieldError className="mt-1">{e.opts[i]}</FieldError>}
              </div>
            ))}
          </div>
          <Button type="button" variant="outline" className="self-start" onClick={() => setOpts((all) => [...all, { id: `ao${Date.now()}${all.length}`, name: '', price: '', commission: '' }])}><Plus /> เพิ่มตัวเลือก</Button>
        </FieldSet>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">เปิดใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิดแล้วจะไม่โผล่ตอนขายพ่วง</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} aria-label="เปิดใช้งาน" />
        </label>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">บันทึก</Button>
        </div>
      </form>
    </Modal>
  )
}
