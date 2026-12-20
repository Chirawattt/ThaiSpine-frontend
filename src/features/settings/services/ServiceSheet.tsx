import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { toSatang } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { ResourceKind, Service } from '@/types'

interface Row {
  duration: string
  price: string
  cost: string
  commission: string
}
const toText = (satang: number) => String(satang / 100)
const kindLabel: Record<ResourceKind, string> = { bed: 'เตียง', chair: 'เก้าอี้' }
const MAX_MIN = 480

/** สร้าง/แก้บริการ — ตรวจครบก่อนบันทึก: ชื่อ ที่ใช้ได้ ช่วงเวลา (ไม่ซ้ำ หาร 15 ลงตัว) ราคา > 0 ค่ามือไม่เกินราคา */
export function ServiceSheet({ service, groupId, onClose }: { service?: Service; groupId?: string; onClose: () => void }) {
  const { serviceGroups, saveService } = useStore()
  const [name, setName] = useState(service?.name ?? '')
  const [short, setShort] = useState(service && service.short !== service.name ? service.short : '')
  const [nameEn, setNameEn] = useState(service?.nameEn ?? '')
  const [group, setGroup] = useState(service?.groupId ?? groupId ?? serviceGroups[0]?.id ?? '')
  const [kinds, setKinds] = useState<ResourceKind[]>(service?.bedKinds ?? ['bed'])
  const [active, setActive] = useState(service?.active ?? true)
  const [rows, setRows] = useState<Row[]>(
    service?.variants.map((v) => ({ duration: String(v.duration), price: toText(v.price), cost: toText(v.cost), commission: toText(v.commission) })) ?? [{ duration: '60', price: '', cost: '', commission: '' }],
  )
  const [tried, setTried] = useState(false)
  const [serverError, setServerError] = useState('')

  const setRow = (i: number, patch: Partial<Row>) => setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  const errors = {
    name: name.trim() ? '' : 'ใส่ชื่อบริการ',
    group: group ? '' : 'เลือกกลุ่ม (สร้างกลุ่มก่อนถ้ายังไม่มี)',
    kinds: kinds.length ? '' : 'เลือกอย่างน้อย 1 อย่าง ไม่งั้นจองไม่ได้',
    rows: rows.map((r, i) => {
      const d = Number(r.duration)
      if (!Number.isInteger(d) || d <= 0 || d % 15 !== 0 || d > MAX_MIN) return `เวลาต้องเป็นนาที หาร 15 ลงตัว ไม่เกิน ${MAX_MIN}`
      if (rows.some((o, j) => j !== i && Number(o.duration) === d)) return 'ช่วงเวลาซ้ำกัน'
      const price = toSatang(r.price)
      if (price <= 0) return 'ใส่ราคามากกว่า 0'
      if (toSatang(r.commission) > price) return 'ค่ามือมากกว่าราคาไม่ได้'
      if (toSatang(r.cost) < 0 || toSatang(r.commission) < 0) return 'ใส่ตัวเลขตั้งแต่ 0 ขึ้นไป'
      return ''
    }),
  }
  const invalid = !!(errors.name || errors.group || errors.kinds || errors.rows.some(Boolean) || !rows.length)

  const save = async () => {
    setTried(true)
    if (invalid) return
    const n = name.trim()
    const err = await saveService({
      id: service?.id ?? `sv${Date.now()}`,
      groupId: group,
      name: n,
      short: short.trim() || n,
      nameEn: nameEn.trim() || n,
      bedKinds: kinds,
      active,
      variants: rows
        .map((r) => ({ duration: Number(r.duration), price: toSatang(r.price), cost: toSatang(r.cost), commission: toSatang(r.commission) }))
        .sort((a, b) => a.duration - b.duration),
    })
    if (err) return setServerError(err)
    toast.success(service ? 'บันทึกบริการแล้ว' : 'สร้างบริการแล้ว')
    onClose()
  }
  const show = (m: string) => tried && m

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined} className="w-full gap-0 bg-white data-[side=right]:sm:max-w-xl">
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <SheetHeader className="border-b border-wood-100 px-5 py-3.5 pr-12">
            <SheetTitle className="text-lg font-semibold">{service ? `แก้ไข ${service.name}` : 'สร้างบริการ'}</SheetTitle>
            <SheetDescription className="sr-only">ตั้งชื่อ กลุ่ม ช่วงเวลา ราคา และค่ามือของบริการ</SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
            <Field data-invalid={!!show(errors.name)}>
              <FieldLabel htmlFor="sv-name">ชื่อบริการ <span className="text-danger">*</span></FieldLabel>
              <Input id="sv-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!show(errors.name)} aria-describedby="sv-name-err" />
              {show(errors.name) && <FieldError id="sv-name-err">{errors.name}</FieldError>}
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="sv-short">ชื่อสั้น (บนการ์ดตารางคิว)</FieldLabel>
                <Input id="sv-short" value={short} placeholder={name || 'ใช้ชื่อบริการ'} onChange={(e) => setShort(e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="sv-en">ชื่ออังกฤษ (สลิปค่ามือ)</FieldLabel>
                <Input id="sv-en" value={nameEn} placeholder={name || 'ใช้ชื่อบริการ'} onChange={(e) => setNameEn(e.target.value)} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!show(errors.group)}>
                <FieldLabel htmlFor="sv-group">กลุ่มบริการ</FieldLabel>
                <Select value={group} onValueChange={setGroup}>
                  <SelectTrigger id="sv-group" className="w-full"><SelectValue placeholder="เลือกกลุ่ม" /></SelectTrigger>
                  <SelectContent>
                    {serviceGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {show(errors.group) && <FieldError>{errors.group}</FieldError>}
              </Field>
              <FieldSet>
                <FieldLegend variant="label">ใช้ได้กับ</FieldLegend>
                <ToggleGroup type="multiple" variant="chip" value={kinds} onValueChange={(v) => setKinds(v as ResourceKind[])} aria-label="ใช้ได้กับ">
                  {(Object.keys(kindLabel) as ResourceKind[]).map((k) => <ToggleGroupItem key={k} value={k}>{kindLabel[k]}</ToggleGroupItem>)}
                </ToggleGroup>
                {show(errors.kinds) && <FieldError>{errors.kinds}</FieldError>}
              </FieldSet>
            </div>

            <FieldSet>
              <FieldLegend variant="label">ช่วงเวลาและราคา <span className="text-danger">*</span></FieldLegend>
              <p className="-mt-1 text-sm text-ink/70">ค่ามือคือที่จ่ายให้หมอต่อรอบ เท่ากันทุกคน (ใช้คิดในหน้าค่ามือ) ส่วนต้นทุนเก็บไว้ก่อน ยังไม่ใช้ในรายงาน</p>
              <div className="space-y-2">
                <div className="grid grid-cols-[4.5rem_1fr_1fr_1fr_2.5rem] gap-2 text-sm text-ink/70" aria-hidden>
                  <span>นาที</span><span>ราคา (บาท)</span><span>ต้นทุน (บาท)</span><span>ค่ามือ (บาท)</span><span />
                </div>
                {rows.map((r, i) => (
                  <div key={i}>
                    <div className="grid grid-cols-[4.5rem_1fr_1fr_1fr_2.5rem] items-center gap-2">
                      <Input aria-label={`ช่วงที่ ${i + 1} นาที`} inputMode="numeric" value={r.duration} onChange={(e) => setRow(i, { duration: e.target.value })} aria-invalid={!!show(errors.rows[i])} />
                      <Input aria-label={`ช่วงที่ ${i + 1} ราคา`} inputMode="decimal" value={r.price} onChange={(e) => setRow(i, { price: e.target.value })} aria-invalid={!!show(errors.rows[i])} />
                      <Input aria-label={`ช่วงที่ ${i + 1} ต้นทุน`} inputMode="decimal" value={r.cost} placeholder="0" onChange={(e) => setRow(i, { cost: e.target.value })} />
                      <Input aria-label={`ช่วงที่ ${i + 1} ค่ามือ`} inputMode="decimal" value={r.commission} placeholder="0" onChange={(e) => setRow(i, { commission: e.target.value })} />
                      <Button type="button" variant="ghost" size="icon" className="text-ink/50 hover:text-danger" aria-label={`ลบช่วงที่ ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((all) => all.filter((_, j) => j !== i))}>
                        <Trash2 />
                      </Button>
                    </div>
                    {show(errors.rows[i]) && <FieldError className="mt-1">{errors.rows[i]}</FieldError>}
                  </div>
                ))}
              </div>
              <Button type="button" variant="outline" className="self-start" onClick={() => setRows((all) => [...all, { duration: String(Math.max(0, ...all.map((r) => Number(r.duration) || 0)) + 30), price: '', cost: '', commission: '' }])}>
                <Plus /> เพิ่มช่วงเวลา
              </Button>
            </FieldSet>

            <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
              <span>
                <span className="block font-medium">เปิดใช้งาน</span>
                <span className="block text-sm text-ink/70">ปิดแล้วจะไม่โผล่ตอนจอง ออเดอร์เก่ายังดูได้ตามปกติ</span>
              </span>
              <Switch checked={active} onCheckedChange={setActive} aria-label="เปิดใช้งาน" />
            </label>

            {serverError && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{serverError}</p>}
          </div>

          <SheetFooter className="flex-row justify-end gap-3 border-t border-wood-100 px-5 py-3">
            <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit">บันทึก</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
