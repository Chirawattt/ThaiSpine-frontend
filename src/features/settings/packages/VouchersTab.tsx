import { List, MoreHorizontal, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { DateRangeField } from '@/components/DateRangeField'
import { FilterSelect } from '@/components/DataTable'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { addDays, baht, thaiDateShort, toSatang, todayISO } from '@/lib/format'
import { intError, kindLabel, valueError, valueFromInput, valueLabel, valueText, valueToInput } from '@/lib/package'
import { ALL } from '@/lib/table'
import { useStore } from '@/mock/store'
import type { Scope, VoucherCampaign, VoucherKind } from '@/types'
import { Choice } from '../SettingsShell'
import { ConfirmDelete } from '../services/ConfirmDelete'
import { CodesDialog } from './CodesDialog'
import { ScopeField } from './ScopeField'

const GRID = 'grid grid-cols-[minmax(0,2fr)_6rem_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_7.5rem_2.5rem] items-center gap-3'
const purposeLabel: Record<VoucherCampaign['purpose'], string> = { sale: 'ขาย', giveaway: 'แจก' }
const activeLabel: [string, string][] = [['on', 'ใช้งาน'], ['off', 'ปิดใช้งาน']]
// วอเชอร์ไม่มีประเภท "ชั่วโมง"
const kinds = Object.entries(kindLabel).filter(([k]) => k !== 'hours') as [VoucherKind, string][]

const when = (v: VoucherCampaign) => (v.purpose === 'sale' ? `ใช้ได้ ${v.validityDays} วันหลังซื้อ` : `${thaiDateShort(v.from)} – ${thaiDateShort(v.to)}`)
const count = (v: VoucherCampaign) => (v.purpose === 'sale' ? `${v.codesPerSale} โค้ด/ครั้งขาย · ฿${baht(v.price)}` : `${v.quota} สิทธิ์`)

export function VouchersTab({ lead }: { lead: ReactNode }) {
  const { voucherCampaigns, saveVoucherCampaign, deleteVoucherCampaign } = useStore()
  const [q, setQ] = useState('')
  const [purpose, setPurpose] = useState(ALL)
  const [kind, setKind] = useState(ALL)
  const [status, setStatus] = useState(ALL)
  const [dlg, setDlg] = useState<{ voucher?: VoucherCampaign } | null>(null)
  const [del, setDel] = useState<VoucherCampaign | null>(null)
  const [codesOf, setCodesOf] = useState<VoucherCampaign | null>(null)
  const needle = q.trim().toLowerCase()
  const list = voucherCampaigns.filter(
    (v) => (!needle || `${v.name} ${v.prefix}`.toLowerCase().includes(needle)) && (purpose === ALL || v.purpose === purpose) && (kind === ALL || v.kind === kind) && (status === ALL || (status === 'on') === v.active),
  )

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {lead}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <FilterSelect label="สำหรับ" value={purpose} onChange={setPurpose} options={Object.entries(purposeLabel)} />
          <FilterSelect label="ประเภท" value={kind} onChange={setKind} options={kinds} />
          <FilterSelect label="สถานะ" value={status} onChange={setStatus} options={activeLabel} />
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
            <Input className="w-48 pl-9" aria-label="ค้นหาวอเชอร์" placeholder="ค้นหาวอเชอร์" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Button onClick={() => setDlg({})}><Plus /> สร้างวอเชอร์</Button>
        </div>
      </header>

      {!voucherCampaigns.length ? (
        <p className="text-ink/70">ยังไม่มีวอเชอร์ กด “สร้างวอเชอร์” เพื่อเริ่มต้น</p>
      ) : !list.length ? (
        <p className="text-ink/70">ไม่พบวอเชอร์ตามที่ค้นหา/กรอง</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-224 space-y-2">
            <div className={`${GRID} px-4 text-sm text-ink/70`} aria-hidden>
              <span>ชื่อวอเชอร์</span><span>สำหรับ</span><span>มูลค่า</span><span>จำนวน</span><span>เวลา</span><span>สถานะ</span><span />
            </div>
            {list.map((v) => (
              <div key={v.id} className={`${GRID} rounded-xl border border-wood-100 bg-white px-4 py-3 ${v.active ? '' : 'bg-wood-50/60 text-ink/60'}`}>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{v.name}</span>
                  <span className="block text-sm text-ink/60">โค้ด {v.prefix}…</span>
                </span>
                <span><span className={`rounded-full px-2.5 py-0.5 text-sm ${v.purpose === 'sale' ? 'bg-honey-100 text-honey-600' : 'bg-leaf-100 text-leaf-600'}`}>{purposeLabel[v.purpose]}</span></span>
                <span className="text-sm"><span className="block">{valueText(v.kind, v.value)}</span><span className="block text-ink/60">{kindLabel[v.kind]}</span></span>
                <span className="text-sm">{count(v)}</span>
                <span className="text-sm">{when(v)}</span>
                <span><span className={`rounded-full px-2.5 py-0.5 text-sm ${v.active ? 'bg-leaf-100 text-leaf-600' : 'bg-wood-100 text-ink/70'}`}>{v.active ? 'ใช้งาน' : 'ปิดใช้งาน'}</span></span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`เมนู ${v.name}`}><MoreHorizontal /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onSelect={() => setCodesOf(v)}><List /> ดูโค้ด</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setDlg({ voucher: v })}><Pencil /> แก้ไข</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => { saveVoucherCampaign({ ...v, active: !v.active }); toast.success(v.active ? `ปิดใช้งาน ${v.name} แล้ว` : `เปิดใช้งาน ${v.name} แล้ว`) }}><Power /> {v.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDel(v)}><Trash2 /> ลบ</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </div>
        </div>
      )}

      {dlg && <VoucherDialog voucher={dlg.voucher} onClose={() => setDlg(null)} />}
      {codesOf && <CodesDialog campaign={codesOf} onClose={() => setCodesOf(null)} />}
      {del && <ConfirmDelete title={`ลบ ${del.name}?`} onConfirm={() => deleteVoucherCampaign(del.id)} onClose={() => setDel(null)} />}
    </div>
  )
}


function VoucherDialog({ voucher, onClose }: { voucher?: VoucherCampaign; onClose: () => void }) {
  const { voucherCampaigns, saveVoucherCampaign, vouchers, serviceGroups, services, productGroups, products } = useStore()
  const [name, setName] = useState(voucher?.name ?? '')
  const [purpose, setPurpose] = useState<VoucherCampaign['purpose']>(voucher?.purpose ?? 'sale')
  const [kind, setKind] = useState<VoucherKind>(voucher?.kind ?? 'cash')
  const [value, setValue] = useState(voucher ? valueToInput(voucher.kind, voucher.value) : '')
  const [prefix, setPrefix] = useState(voucher?.prefix ?? '')
  const [price, setPrice] = useState(voucher ? String(voucher.price / 100) : '0')
  const [codes, setCodes] = useState(String(voucher?.codesPerSale || 1))
  const [days, setDays] = useState(String(voucher?.validityDays || 30))
  const [range, setRange] = useState({ from: voucher?.from || todayISO(), to: voucher?.to || addDays(todayISO(), 30) })
  const [quota, setQuota] = useState(String(voucher?.quota || 100))
  const [svc, setSvc] = useState<Scope>(voucher?.services ?? { mode: 'all', ids: [] })
  const [prod, setProd] = useState<Scope>(voucher?.products ?? { mode: 'all', ids: [] })
  const [active, setActive] = useState(voucher?.active ?? true)
  const [tried, setTried] = useState(false)

  const sale = purpose === 'sale'
  // ออกโค้ดไปแล้ว เงื่อนไขของโค้ดเปลี่ยนไม่ได้ (โค้ดเก็บสำเนาไว้) — แก้ได้แค่ชื่อ ราคาขาย วันที่ จำนวน และสถานะ
  const issued = vouchers.filter((x) => x.campaignId === voucher?.id).length
  const locked = issued > 0
  const svcGroups = serviceGroups.map((g) => ({ id: g.id, name: g.name, items: services.filter((s) => s.groupId === g.id && s.active) }))
  const prodGroups = productGroups.map((g) => ({ id: g.id, name: g.name, items: products.filter((p) => p.groupId === g.id && p.active) }))
  const svcIds = svc.ids.filter((id) => svcGroups.some((g) => g.items.some((s) => s.id === id)))
  const prodIds = prod.ids.filter((id) => prodGroups.some((g) => g.items.some((p) => p.id === id)))
  const e = {
    name: !name.trim() ? 'ใส่ชื่อวอเชอร์' : voucherCampaigns.some((x) => x.id !== voucher?.id && x.name.trim() === name.trim()) ? 'ชื่อนี้มีอยู่แล้ว' : '',
    value: valueError(kind, value),
    prefix: !/^[A-Z0-9]{1,5}$/.test(prefix) ? 'ใส่ตัวอักษร A–Z หรือเลข 0–9 ความยาว 1–5 ตัว' : voucherCampaigns.some((x) => x.id !== voucher?.id && x.prefix === prefix) ? 'คำนำหน้านี้ถูกใช้แล้ว' : '',
    price: sale && (!price.trim() || !(toSatang(price) >= 0)) ? 'ใส่ราคาขายตั้งแต่ 0 ขึ้นไป' : '',
    codes: sale ? intError(codes) || (Number(codes) > 100 ? 'ไม่เกิน 100 โค้ดต่อการขาย' : '') : '',
    days: sale ? intError(days) : '',
    quota: sale ? '' : intError(quota, Math.max(1, issued)) || (Number(quota) > 1000 ? 'ไม่เกิน 1,000 สิทธิ์' : ''),
    svc: svc.mode === 'some' && !svcIds.length ? 'เลือกบริการอย่างน้อย 1 อย่าง' : '',
    prod: prod.mode === 'some' && !prodIds.length ? 'เลือกสินค้าอย่างน้อย 1 อย่าง' : '',
  }
  const show = (m: string) => (tried ? m : '')
  const save = () => {
    setTried(true)
    if (Object.values(e).some(Boolean)) return
    saveVoucherCampaign({
      id: voucher?.id ?? `vc${Date.now()}`,
      name: name.trim(),
      purpose,
      kind,
      value: valueFromInput(kind, value),
      prefix,
      services: { mode: svc.mode, ids: svc.mode === 'some' ? svcIds : [] },
      products: { mode: prod.mode, ids: prod.mode === 'some' ? prodIds : [] },
      active,
      // ช่องของอีกแบบเก็บเป็นศูนย์ ไม่ให้ค่าเก่าค้าง
      price: sale ? toSatang(price) : 0,
      codesPerSale: sale ? Number(codes) : 0,
      validityDays: sale ? Number(days) : 0,
      from: sale ? '' : range.from,
      to: sale ? '' : range.to,
      quota: sale ? 0 : Number(quota),
    })
    toast.success(voucher ? 'บันทึกวอเชอร์แล้ว' : 'สร้างวอเชอร์แล้ว')
    onClose()
  }
  const text = (id: string, label: string, v: string, set: (s: string) => void, err: string, extra?: { mode?: 'decimal' | 'numeric'; hint?: string; disabled?: boolean }) => (
    <Field data-invalid={!!show(err)}>
      <FieldLabel htmlFor={id}>{label} <span className="text-danger">*</span></FieldLabel>
      <Input id={id} inputMode={extra?.mode} disabled={extra?.disabled} value={v} onChange={(ev) => set(ev.target.value)} aria-invalid={!!show(err)} />
      {extra?.hint && !show(err) && <p className="text-sm text-ink/60">{extra.hint}</p>}
      {show(err) && <FieldError>{err}</FieldError>}
    </Field>
  )

  return (
    <Modal title={voucher ? `แก้ไข ${voucher.name}` : 'สร้างวอเชอร์'} onClose={onClose} wide>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        {locked && <p role="note" className="rounded-lg bg-honey-100 px-3 py-2 text-sm">ออกโค้ดไปแล้ว {issued} โค้ด — แก้ประเภท มูลค่า คำนำหน้า และขอบเขตการใช้ไม่ได้ ถ้าต้องเปลี่ยนให้สร้างวอเชอร์ใหม่</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!show(e.name)}>
            <FieldLabel htmlFor="vc-name">ชื่อวอเชอร์ <span className="text-danger">*</span></FieldLabel>
            <Input id="vc-name" autoFocus value={name} onChange={(ev) => setName(ev.target.value)} aria-invalid={!!show(e.name)} />
            {show(e.name) && <FieldError>{e.name}</FieldError>}
          </Field>
          <Field>
            <FieldLabel>สำหรับ</FieldLabel>
            <Choice label="สำหรับ" value={purpose} onChange={(p) => !locked && setPurpose(p)} options={[{ value: 'sale', label: 'ขายให้ลูกค้า' }, { value: 'giveaway', label: 'แจกฟรี' }]} />
          </Field>
          <Field>
            <FieldLabel htmlFor="vc-kind">ประเภทวอเชอร์ <span className="text-danger">*</span></FieldLabel>
            <Select value={kind} disabled={locked} onValueChange={(v) => { setKind(v as VoucherKind); setValue('') }}>
              <SelectTrigger id="vc-kind" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{kinds.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          {text('vc-value', valueLabel[kind], value, setValue, e.value, { mode: 'decimal', disabled: locked })}
          <Field data-invalid={!!show(e.prefix)}>
            <FieldLabel htmlFor="vc-prefix">รูปแบบโค้ด (คำนำหน้า) <span className="text-danger">*</span></FieldLabel>
            <Input id="vc-prefix" maxLength={5} disabled={locked} value={prefix} onChange={(ev) => setPrefix(ev.target.value.toUpperCase())} aria-invalid={!!show(e.prefix)} />
            <p className="text-sm text-ink/60">ตัวอย่างโค้ด: {prefix || 'XXXXX'}7KQ2MX (สุ่ม กันเดา)</p>
            {show(e.prefix) && <FieldError>{e.prefix}</FieldError>}
          </Field>
          {sale ? (
            <>
              {text('vc-price', 'ราคาขาย (บาท)', price, setPrice, e.price, { mode: 'decimal', hint: `ขาย 1 ครั้ง = ${Number(codes) || 0} โค้ด ราคาโค้ดละ ฿${baht(Math.round(toSatang(price) / (Number(codes) || 1)))}` })}
              {text('vc-codes', 'จำนวนโค้ดต่อการขาย', codes, setCodes, e.codes, { mode: 'numeric' })}
              {text('vc-days', 'ระยะเวลาใช้งาน (วัน)', days, setDays, e.days, { mode: 'numeric' })}
            </>
          ) : (
            <>
              <Field>
                <FieldLabel>วันที่เริ่มต้น – วันที่สิ้นสุด</FieldLabel>
                <DateRangeField from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
              </Field>
              {text('vc-quota', 'จำนวนสิทธิ์', quota, setQuota, e.quota, { mode: 'numeric', hint: '1 สิทธิ์ = 1 โค้ด ออกให้ตอนบันทึก' })}
            </>
          )}
        </div>
        <fieldset disabled={locked} className="space-y-4 disabled:opacity-60">
          <ScopeField label="บริการ" modes={['all', 'some', 'none']} groups={svcGroups} value={svc} onChange={setSvc} error={show(e.svc)} />
          <ScopeField label="สินค้า" modes={['all', 'some', 'none']} groups={prodGroups} value={prod} onChange={setProd} error={show(e.prod)} />
        </fieldset>
        {svc.mode === 'none' && prod.mode === 'none' && <p role="note" className="text-sm text-danger">เลือก “ใช้ไม่ได้” ทั้งบริการและสินค้า วอเชอร์นี้จะใช้กับอะไรไม่ได้เลย</p>}
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">เปิดใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิดแล้วจะขาย/ใช้วอเชอร์นี้ไม่ได้</span>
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

