import { Banknote, CalendarDays, MoreHorizontal, Pencil, Percent, Plus, Power, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { th } from 'react-day-picker/locale'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { baht, parseISO, thaiDateShort, toISODate, toSatang, todayISO } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { Promotion } from '@/types'
import { ConfirmDelete } from '../services/ConfirmDelete'

const GRID = 'grid grid-cols-[minmax(0,2fr)_7rem_minmax(0,1.4fr)_8rem_2.5rem] items-center gap-3'

function status(p: Promotion, today: string) {
  if (!p.active) return { label: 'ปิดใช้งาน', tone: 'bg-wood-100 text-ink/70' }
  if (p.to < today) return { label: 'หมดอายุ', tone: 'bg-danger/10 text-danger' }
  if (p.from > today) return { label: 'ยังไม่เริ่ม', tone: 'bg-honey-100 text-honey-600' }
  return { label: 'ใช้งาน', tone: 'bg-leaf-100 text-leaf-600' }
}

export function PromotionsPage() {
  const { promotions, savePromotion, deletePromotion } = useStore()
  const [dlg, setDlg] = useState<{ promo?: Promotion } | null>(null)
  const [del, setDel] = useState<Promotion | null>(null)
  const today = todayISO()
  // ใช้งานอยู่ขึ้นก่อน แล้วเรียงตามวันสิ้นสุดใหม่ → เก่า
  const rank = (p: Promotion) => (status(p, today).label === 'ใช้งาน' ? 0 : 1)
  const list = [...promotions].sort((a, b) => rank(a) - rank(b) || b.to.localeCompare(a.to))

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-2xl font-semibold">โปรโมชั่น</h1>
        <Button className="ml-auto" onClick={() => setDlg({})}><Plus /> สร้างโปรโมชั่น</Button>
      </header>

      {!list.length ? (
        <p className="text-ink/70">ยังไม่มีโปรโมชั่น กด “สร้างโปรโมชั่น” เพื่อเริ่มต้น</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-176 space-y-2">
            <div className={`${GRID} px-4 text-sm text-ink/70`} aria-hidden>
              <span>ชื่อ</span><span>ส่วนลด</span><span>วันที่ใช้ได้</span><span>สถานะ</span><span />
            </div>
            {list.map((p) => {
              const st = status(p, today)
              return (
                <div key={p.id} className={`${GRID} rounded-xl border border-wood-100 bg-white px-4 py-3`}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full ${p.kind === 'pct' ? 'bg-leaf-100 text-leaf-600' : 'bg-honey-100 text-honey-600'}`} aria-hidden>
                      {p.kind === 'pct' ? <Percent className="size-4" /> : <Banknote className="size-4" />}
                    </span>
                    <span className="truncate font-medium">{p.name}</span>
                  </span>
                  <span className="tabular-nums">{p.kind === 'pct' ? `${p.value} %` : `${baht(p.value)} บาท`}</span>
                  <span className="text-sm">{thaiDateShort(p.from)} – {thaiDateShort(p.to)}</span>
                  <span><span className={`rounded-full px-2.5 py-0.5 text-sm ${st.tone}`}>{st.label}</span></span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`เมนู ${p.name}`}><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setDlg({ promo: p })}><Pencil /> แก้ไข</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => { savePromotion({ ...p, active: !p.active }); toast.success(p.active ? `ปิดใช้งาน ${p.name} แล้ว` : `เปิดใช้งาน ${p.name} แล้ว`) }}><Power /> {p.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setDel(p)}><Trash2 /> ลบ</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {dlg && <PromotionDialog promo={dlg.promo} onClose={() => setDlg(null)} />}
      {del && <ConfirmDelete title={`ลบ ${del.name}?`} onConfirm={() => deletePromotion(del.id)} onClose={() => setDel(null)} />}
    </div>
  )
}

function PromotionDialog({ promo, onClose }: { promo?: Promotion; onClose: () => void }) {
  const { promotions, savePromotion } = useStore()
  const [name, setName] = useState(promo?.name ?? '')
  const [kind, setKind] = useState<Promotion['kind']>(promo?.kind ?? 'pct')
  const [value, setValue] = useState(promo ? String(promo.kind === 'pct' ? promo.value : promo.value / 100) : '')
  const [from, setFrom] = useState(promo?.from ?? todayISO())
  const [to, setTo] = useState(promo?.to ?? todayISO())
  const [active, setActive] = useState(promo?.active ?? true)
  const [tried, setTried] = useState(false)

  const n = Number.parseFloat(value)
  const e = {
    name: !name.trim() ? 'ใส่ชื่อโปรโมชั่น' : promotions.some((x) => x.id !== promo?.id && x.name.trim() === name.trim()) ? 'ชื่อนี้มีอยู่แล้ว' : '',
    value:
      !(n > 0) ? 'ใส่ส่วนลดมากกว่า 0'
      : kind === 'pct' && (n > 100 || !Number.isInteger(n)) ? 'ใส่เปอร์เซ็นต์เป็นจำนวนเต็ม 1–100'
      : '',
  }
  const show = (m: string) => tried && m
  const save = () => {
    setTried(true)
    if (e.name || e.value) return
    savePromotion({ id: promo?.id ?? `pm${Date.now()}`, name: name.trim(), kind, value: kind === 'pct' ? n : toSatang(value), from, to, active })
    toast.success(promo ? 'บันทึกโปรโมชั่นแล้ว' : 'สร้างโปรโมชั่นแล้ว')
    onClose()
  }

  return (
    <Modal title={promo ? `แก้ไข ${promo.name}` : 'สร้างโปรโมชั่น'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        <Field data-invalid={!!show(e.name)}>
          <FieldLabel htmlFor="pm-name">ชื่อโปรโมชั่น <span className="text-danger">*</span></FieldLabel>
          <Input id="pm-name" autoFocus value={name} onChange={(ev) => setName(ev.target.value)} aria-invalid={!!show(e.name)} />
          {show(e.name) && <FieldError>{e.name}</FieldError>}
        </Field>
        <Field data-invalid={!!show(e.value)}>
          <FieldLabel htmlFor="pm-value">ส่วนลด <span className="text-danger">*</span></FieldLabel>
          <div className="flex gap-2">
            <Input id="pm-value" inputMode="decimal" value={value} onChange={(ev) => setValue(ev.target.value)} aria-invalid={!!show(e.value)} />
            <ToggleGroup type="single" variant="outline" spacing={0} value={kind} onValueChange={(v) => v && setKind(v as Promotion['kind'])} aria-label="หน่วยส่วนลด">
              <ToggleGroupItem value="pct" className="px-4 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900" aria-label="เปอร์เซ็นต์">%</ToggleGroupItem>
              <ToggleGroupItem value="amount" className="px-4 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900" aria-label="บาท">฿</ToggleGroupItem>
            </ToggleGroup>
          </div>
          {show(e.value) && <FieldError>{e.value}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>วันที่ใช้โปรโมชั่นได้</FieldLabel>
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" className="justify-start font-normal" aria-label={`ช่วงวันที่ ${thaiDateShort(from)} ถึง ${thaiDateShort(to)} — เปลี่ยน`}>
                <CalendarDays className="text-wood-600" aria-hidden />
                {thaiDateShort(from)} – {thaiDateShort(to)}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="range"
                locale={th}
                numberOfMonths={2}
                className="[--cell-size:--spacing(10)]"
                formatters={{ formatCaption: (m) => m.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) }}
                defaultMonth={parseISO(from)}
                selected={{ from: parseISO(from), to: parseISO(to) }}
                onSelect={(r) => { if (r?.from) { setFrom(toISODate(r.from)); setTo(toISODate(r.to ?? r.from)) } }}
              />
            </PopoverContent>
          </Popover>
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">เปิดใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิดแล้วจะไม่ขึ้นให้เลือกตอนชำระเงิน</span>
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
