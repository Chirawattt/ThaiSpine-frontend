import { useState } from 'react'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Toggle } from '@/components/ui/toggle'
import { useStore } from '@/mock/store'
import type { DayHours, StoreInfo } from '@/types'
import { Card, Section, SettingsShell, Tabs } from './SettingsShell'
import { useDraft } from './useDraft'

type Tab = 'info' | 'hours'

// จันทร์ก่อน; index = วันในสัปดาห์ของ JS (0 = อาทิตย์)
const DAYS = [
  { i: 1, label: 'วันจันทร์' }, { i: 2, label: 'วันอังคาร' }, { i: 3, label: 'วันพุธ' }, { i: 4, label: 'วันพฤหัสบดี' },
  { i: 5, label: 'วันศุกร์' }, { i: 6, label: 'วันเสาร์' }, { i: 0, label: 'วันอาทิตย์' },
]

const pad = (n: number) => String(n).padStart(2, '0')
const toTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
// ทุก 30 นาที; ปิดได้ถึง 24:00 (เที่ยงคืน)
const OPEN_AT = Array.from({ length: 48 }, (_, i) => i * 30)
const CLOSE_AT = Array.from({ length: 48 }, (_, i) => (i + 1) * 30)

const infoErrors = (i: StoreInfo) => {
  const e: Partial<Record<keyof StoreInfo, string>> = {}
  if (!i.name.trim()) e.name = 'กรอกชื่อร้าน'
  if (i.email.trim() && !/^\S+@\S+\.\S+$/.test(i.email.trim())) e.email = 'รูปแบบอีเมลไม่ถูกต้อง'
  const digits = i.phone.replace(/\D/g, '')
  if (i.phone.trim() && (digits.length < 9 || digits.length > 10)) e.phone = 'เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก'
  return e
}

function TimeSelect({ label, value, options, disabled, invalid, onChange }: { label: string; value: number; options: number[]; disabled: boolean; invalid?: boolean; onChange: (m: number) => void }) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))} disabled={disabled}>
      <SelectTrigger aria-label={label} aria-invalid={invalid} className="w-28 tabular-nums"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map((m) => <SelectItem key={m} value={String(m)}>{toTime(m)}</SelectItem>)}</SelectContent>
    </Select>
  )
}

export function StorePage() {
  const { shop, saveShop } = useStore()
  const d = useDraft(shop, saveShop)
  const [tab, setTab] = useState<Tab>('info')
  const { info, hours } = d.draft
  const errors = infoErrors(info)
  const badHours = hours.some((h) => h.open && h.to <= h.from)
  const setInfo = (patch: Partial<StoreInfo>) => d.setDraft((s) => ({ ...s, info: { ...s.info, ...patch } }))
  const setDay = (i: number, patch: Partial<DayHours>) => d.setDraft((s) => ({ ...s, hours: s.hours.map((h, k) => (k === i ? { ...h, ...patch } : h)) }))

  // เปิดโหมด "เวลาเดียวกันทุกวัน" เองถ้าทุกวันที่เปิดใช้เวลาเดียวกันอยู่แล้ว
  const openDays = hours.filter((h) => h.open)
  const [same, setSame] = useState(() => openDays.every((h) => h.from === openDays[0].from && h.to === openDays[0].to))
  const setAll = (patch: Partial<DayHours>) => d.setDraft((s) => ({ ...s, hours: s.hours.map((h) => ({ ...h, ...patch })) }))
  const ref = openDays[0] ?? hours[0]

  const text = (k: keyof StoreInfo) => ({
    value: info[k],
    onChange: (e: { target: { value: string } }) => setInfo({ [k]: e.target.value }),
    ...(errors[k] ? { 'aria-invalid': true } : {}),
  })

  const timeRow = (h: DayHours, onChange: (p: Partial<DayHours>) => void, label: string) => (
    <div className="flex items-center gap-2">
      <TimeSelect label={`${label} เวลาเปิด`} value={h.from} options={OPEN_AT} disabled={!h.open} onChange={(from) => onChange({ from })} />
      <span aria-hidden>–</span>
      <TimeSelect label={`${label} เวลาปิด`} value={h.to} options={CLOSE_AT} disabled={!h.open} invalid={h.open && h.to <= h.from} onChange={(to) => onChange({ to })} />
    </div>
  )

  return (
    <SettingsShell title="ข้อมูลร้าน" dirty={d.dirty} canSave={Object.keys(errors).length === 0 && !badHours} onSave={d.save} onReset={d.reset}>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'info', label: 'ข้อมูลร้าน' }, { value: 'hours', label: 'เวลาเปิด/ปิดร้าน' }]} />
      <Card>
        {tab === 'info' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="st-code">รหัสร้าน (Store ID)</FieldLabel>
              <Input id="st-code" value={info.code} readOnly className="bg-muted/50" />
            </Field>
            <span className="hidden sm:block" />
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="st-name">ชื่อร้าน <span className="text-danger">*</span></FieldLabel>
              <Input id="st-name" {...text('name')} />
              {errors.name && <FieldError>{errors.name}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="st-branch">ชื่อสาขา</FieldLabel>
              <Input id="st-branch" {...text('branch')} />
            </Field>
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="st-email">อีเมล</FieldLabel>
              <Input id="st-email" type="email" {...text('email')} />
              {errors.email && <FieldError>{errors.email}</FieldError>}
            </Field>
            <Field data-invalid={!!errors.phone}>
              <FieldLabel htmlFor="st-phone">เบอร์โทรศัพท์</FieldLabel>
              <Input id="st-phone" inputMode="tel" {...text('phone')} />
              {errors.phone && <FieldError>{errors.phone}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="st-fb">Facebook (ลิงก์)</FieldLabel>
              <Input id="st-fb" {...text('facebook')} />
            </Field>
            <Field>
              <FieldLabel htmlFor="st-line">LINE ID</FieldLabel>
              <Input id="st-line" {...text('lineId')} />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="st-addr">ที่อยู่ร้าน</FieldLabel>
              <Textarea id="st-addr" rows={3} {...text('address')} />
            </Field>
          </div>
        )}
        {tab === 'hours' && (
          <Section title="วันและเวลาเปิด/ปิดร้าน" hint="กดชื่อวันเพื่อเปิด/ปิดร้านวันนั้น เวลาปิด 24:00 = ปิดเที่ยงคืน">
            <label className="flex items-center gap-3 py-1 text-sm">
              <Switch checked={same} onCheckedChange={(on) => { setSame(on); if (on) setAll({ from: ref.from, to: ref.to }) }} />
              ใช้เวลาเปิด/ปิดเดียวกันทุกวัน
            </label>
            {same && <div className="py-1">{timeRow(ref, setAll, 'ทุกวัน')}</div>}
            <ul className="divide-y divide-wood-100">
              {DAYS.map(({ i, label }) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <Toggle variant="chip" pressed={hours[i].open} onPressedChange={(open) => setDay(i, { open })} className="min-w-32 justify-center">{label}</Toggle>
                  {hours[i].open ? (!same && timeRow(hours[i], (p) => setDay(i, p), label)) : <span className="text-sm text-ink/70">ปิดทำการ</span>}
                </li>
              ))}
            </ul>
            {badHours && <p role="alert" className="text-sm text-danger">เวลาปิดต้องอยู่หลังเวลาเปิด</p>}
          </Section>
        )}
      </Card>
    </SettingsShell>
  )
}
