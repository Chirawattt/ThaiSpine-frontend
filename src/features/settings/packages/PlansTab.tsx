import { MoreHorizontal, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { FilterSelect } from '@/components/DataTable'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { baht, toSatang } from '@/lib/format'
import { intError, kindLabel, valueError, valueFromInput, valueLabel, valueText, valueToInput } from '@/lib/package'
import { ALL } from '@/lib/table'
import { useStore } from '@/mock/store'
import type { PackageKind, PackagePlan, Scope } from '@/types'
import { ConfirmDelete } from '../services/ConfirmDelete'
import { ScopeField } from './ScopeField'

const GRID = 'grid grid-cols-[minmax(0,2fr)_8rem_6rem_minmax(0,1.2fr)_6.5rem_8rem_2.5rem] items-center gap-3'
const activeLabel: [string, string][] = [['on', 'ใช้งาน'], ['off', 'ปิดใช้งาน']]

export function PlansTab({ lead }: { lead: ReactNode }) {
  const { packagePlans, savePackagePlan, deletePackagePlan } = useStore()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState(ALL)
  const [status, setStatus] = useState(ALL)
  const [dlg, setDlg] = useState<{ plan?: PackagePlan } | null>(null)
  const [del, setDel] = useState<PackagePlan | null>(null)
  const needle = q.trim().toLowerCase()
  const list = packagePlans.filter((p) => (!needle || p.name.toLowerCase().includes(needle)) && (kind === ALL || p.kind === kind) && (status === ALL || (status === 'on') === p.active))

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {lead}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <FilterSelect label="ประเภท" value={kind} onChange={setKind} options={Object.entries(kindLabel)} />
          <FilterSelect label="สถานะ" value={status} onChange={setStatus} options={activeLabel} />
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
            <Input className="w-52 pl-9" aria-label="ค้นหาแพ็กเกจ" placeholder="ค้นหาแพ็กเกจ" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Button onClick={() => setDlg({})}><Plus /> สร้างแพ็กเกจ</Button>
        </div>
      </header>

      {!packagePlans.length ? (
        <p className="text-ink/70">ยังไม่มีแพ็กเกจ กด “สร้างแพ็กเกจ” เพื่อเริ่มต้น</p>
      ) : !list.length ? (
        <p className="text-ink/70">ไม่พบแพ็กเกจตามที่ค้นหา/กรอง</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-208 space-y-2">
            <div className={`${GRID} px-4 text-sm text-ink/70`} aria-hidden>
              <span>ชื่อแพ็กเกจ</span><span>ประเภท</span><span>ราคาขาย</span><span>ที่ได้รับ</span><span>ใช้ได้ (วัน)</span><span>สถานะ</span><span />
            </div>
            {list.map((p) => (
              <div key={p.id} className={`${GRID} rounded-xl border border-wood-100 bg-white px-4 py-3 ${p.active ? '' : 'bg-wood-50/60 text-ink/60'}`}>
                <span className="truncate font-medium">{p.name}</span>
                <span><span className="rounded-full bg-wood-100 px-2.5 py-0.5 text-sm">{kindLabel[p.kind]}</span></span>
                <span className="tabular-nums">฿{baht(p.price)}</span>
                <span className="text-sm">{valueText(p.kind, p.value, p.uses)}</span>
                <span className="tabular-nums">{p.validityDays}</span>
                <span><span className={`rounded-full px-2.5 py-0.5 text-sm ${p.active ? 'bg-leaf-100 text-leaf-600' : 'bg-wood-100 text-ink/70'}`}>{p.active ? 'ใช้งาน' : 'ปิดใช้งาน'}</span></span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`เมนู ${p.name}`}><MoreHorizontal /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onSelect={() => setDlg({ plan: p })}><Pencil /> แก้ไข</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => { savePackagePlan({ ...p, active: !p.active }); toast.success(p.active ? `ปิดใช้งาน ${p.name} แล้ว` : `เปิดใช้งาน ${p.name} แล้ว`) }}><Power /> {p.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDel(p)}><Trash2 /> ลบ</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </div>
        </div>
      )}

      {dlg && <PlanDialog plan={dlg.plan} onClose={() => setDlg(null)} />}
      {del && <ConfirmDelete title={`ลบ ${del.name}?`} onConfirm={() => deletePackagePlan(del.id)} onClose={() => setDel(null)} />}
    </div>
  )
}

function PlanDialog({ plan, onClose }: { plan?: PackagePlan; onClose: () => void }) {
  const { packagePlans, savePackagePlan, serviceGroups, services } = useStore()
  const [name, setName] = useState(plan?.name ?? '')
  const [kind, setKind] = useState<PackageKind>(plan?.kind ?? 'cash')
  const [price, setPrice] = useState(plan ? String(plan.price / 100) : '')
  const [value, setValue] = useState(plan ? valueToInput(plan.kind, plan.value) : '')
  const [uses, setUses] = useState(String(plan?.uses ?? ''))
  const [days, setDays] = useState(String(plan?.validityDays ?? ''))
  const [scope, setScope] = useState<Scope>(plan?.services ?? { mode: 'all', ids: [] })
  const [active, setActive] = useState(plan?.active ?? true)
  const [tried, setTried] = useState(false)

  const groups = serviceGroups.map((g) => ({ id: g.id, name: g.name, items: services.filter((s) => s.groupId === g.id && s.active) }))
  const ids = scope.ids.filter((id) => groups.some((g) => g.items.some((s) => s.id === id)))
  const e = {
    name: !name.trim() ? 'ใส่ชื่อแพ็กเกจ' : packagePlans.some((x) => x.id !== plan?.id && x.name.trim() === name.trim()) ? 'ชื่อนี้มีอยู่แล้ว' : '',
    price: !(toSatang(price) >= 0) || !price.trim() ? 'ใส่ราคาขายตั้งแต่ 0 ขึ้นไป' : '',
    value: valueError(kind, value),
    uses: kind === 'percent' ? intError(uses) : '',
    days: intError(days),
    scope: scope.mode === 'some' && !ids.length ? 'เลือกบริการอย่างน้อย 1 อย่าง' : '',
  }
  const show = (m: string) => (tried ? m : '')
  const save = () => {
    setTried(true)
    if (Object.values(e).some(Boolean)) return
    savePackagePlan({
      id: plan?.id ?? `pk${Date.now()}`,
      name: name.trim(),
      kind,
      price: toSatang(price),
      value: valueFromInput(kind, value),
      uses: kind === 'percent' ? Number(uses) : undefined,
      validityDays: Number(days),
      services: { mode: scope.mode, ids: scope.mode === 'some' ? ids : [] },
      active,
    })
    toast.success(plan ? 'บันทึกแพ็กเกจแล้ว' : 'สร้างแพ็กเกจแล้ว')
    onClose()
  }

  return (
    <Modal title={plan ? `แก้ไข ${plan.name}` : 'สร้างแพ็กเกจ'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        <Field data-invalid={!!show(e.name)}>
          <FieldLabel htmlFor="pk-name">ชื่อแพ็กเกจ <span className="text-danger">*</span></FieldLabel>
          <Input id="pk-name" autoFocus value={name} onChange={(ev) => setName(ev.target.value)} aria-invalid={!!show(e.name)} />
          {show(e.name) && <FieldError>{e.name}</FieldError>}
        </Field>
        <Field>
          <FieldLabel htmlFor="pk-kind">ประเภทแพ็กเกจ <span className="text-danger">*</span></FieldLabel>
          <Select value={kind} onValueChange={(v) => { setKind(v as PackageKind); setValue('') }}>
            <SelectTrigger id="pk-kind" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(kindLabel).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <ScopeField label="บริการที่ใช้ได้" modes={['all', 'some']} groups={groups} value={scope} onChange={setScope} error={show(e.scope)} />
        <Field data-invalid={!!show(e.price)}>
          <FieldLabel htmlFor="pk-price">ราคาขาย (บาท) <span className="text-danger">*</span></FieldLabel>
          <Input id="pk-price" inputMode="decimal" value={price} onChange={(ev) => setPrice(ev.target.value)} aria-invalid={!!show(e.price)} />
          {show(e.price) && <FieldError>{e.price}</FieldError>}
        </Field>
        <Field data-invalid={!!show(e.value)}>
          <FieldLabel htmlFor="pk-value">{valueLabel[kind]} <span className="text-danger">*</span></FieldLabel>
          <Input id="pk-value" inputMode="decimal" value={value} onChange={(ev) => setValue(ev.target.value)} aria-invalid={!!show(e.value)} />
          {show(e.value) && <FieldError>{e.value}</FieldError>}
        </Field>
        {kind === 'percent' && (
          <Field data-invalid={!!show(e.uses)}>
            <FieldLabel htmlFor="pk-uses">ใช้ส่วนลดได้ (ครั้ง) <span className="text-danger">*</span></FieldLabel>
            <Input id="pk-uses" inputMode="numeric" value={uses} onChange={(ev) => setUses(ev.target.value)} aria-invalid={!!show(e.uses)} />
            {show(e.uses) && <FieldError>{e.uses}</FieldError>}
          </Field>
        )}
        <Field data-invalid={!!show(e.days)}>
          <FieldLabel htmlFor="pk-days">ระยะเวลาใช้งาน (วัน) — นับหลังวันซื้อ <span className="text-danger">*</span></FieldLabel>
          <Input id="pk-days" inputMode="numeric" value={days} onChange={(ev) => setDays(ev.target.value)} aria-invalid={!!show(e.days)} />
          {show(e.days) && <FieldError>{e.days}</FieldError>}
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">เปิดใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิดแล้วจะไม่ขึ้นให้เลือกตอนขายแพ็กเกจ</span>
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
