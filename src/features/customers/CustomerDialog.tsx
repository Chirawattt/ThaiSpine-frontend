import { Briefcase, Cake, CalendarDays, Check, ChevronDown, Globe, HeartPulse, Hourglass, IdCard, Mail, MapPin, Mars, MessageCircle, Phone, ReceiptText, Transgender, User, UserPlus, Venus, VenusAndMars, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { th } from 'react-day-picker/locale'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { genderLabel } from '@/lib/customer'
import { parseISO, thaiDateLong, toISODate, todayISO } from '@/lib/format'
import { ageRanges } from '@/mock/data'
import { useStore, type NewCustomer } from '@/mock/store'
import type { Customer, Gender } from '@/types'

const NONE = 'none'
const genderIcon: Record<Gender, LucideIcon> = { female: Venus, male: Mars, other: Transgender }
// ยังไม่เลือก = ไอคอนสี · เลือกแล้ว = พื้นสีเดียวกัน ไอคอนขาว
const RAINBOW = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6']
const genderTone: Record<Gender, string> = {
  female: 'text-pink-600 hover:text-pink-600 data-[state=on]:hover:text-white data-[state=on]:border-pink-600 data-[state=on]:bg-pink-600 data-[state=on]:hover:bg-pink-700',
  male: 'text-blue-600 hover:text-blue-600 data-[state=on]:hover:text-white data-[state=on]:border-blue-600 data-[state=on]:bg-blue-600 data-[state=on]:hover:bg-blue-700',
  other: 'data-[state=on]:border-transparent data-[state=on]:bg-origin-border data-[state=on]:bg-[linear-gradient(135deg,#ef4444,#f97316,#eab308,#22c55e,#3b82f6,#8b5cf6)] data-[state=on]:[&_svg]:drop-shadow-[0_1px_1px_rgb(0_0_0/0.5)]',
}
const THIS_MONTH = new Date()
type Form = Omit<NewCustomer, 'notes'> & { note: string }
type Errors = Partial<Record<'nickname' | 'phone' | 'email' | 'gender', string>>

const ageFromBirthday = (iso: string) => {
  const b = parseISO(iso)
  const now = new Date()
  const age = now.getFullYear() - b.getFullYear() - (now < new Date(now.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0)
  return age < 20 ? ageRanges[0] : age >= 50 ? ageRanges[4] : ageRanges[Math.floor(age / 10) - 1]
}

/** สร้างลูกค้าใหม่ (ไม่ส่ง customer) หรือแก้ไขลูกค้าเดิม */
export function CustomerDialog({ customer, prefill, onClose, onSaved }: { customer?: Customer; prefill?: { nickname?: string; phone?: string }; onClose: () => void; onSaved?: (id: string) => void }) {
  const { addCustomer, updateCustomer, settings, nationalities, occupations } = useStore()
  // ตัวเลือกที่ปิดใช้งานแล้วไม่ขึ้นให้เลือก ยกเว้นค่าที่ลูกค้าคนนี้ใช้อยู่
  const pick = (list: typeof nationalities, current?: string) => list.filter((o) => o.active || o.name === current).map((o) => o.name)
  const [f, setF] = useState<Form>(() => ({ ...prefill, ...customer, nickname: customer?.nickname ?? prefill?.nickname ?? '', note: '' }))
  const [errors, setErrors] = useState<Errors>({})
  const extraKeys = ['firstName', 'lastName', 'birthday', 'occupation', 'email', 'taxId', 'address', 'lineId'] as const
  // ข้อมูลเพิ่มเติมพับไว้ก่อน เปิดเองถ้าลูกค้าเดิมกรอกไว้แล้ว
  const [more, setMore] = useState(() => extraKeys.some((k) => customer?.[k]))
  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }))
  const text = (k: keyof Form) => ({ value: (f[k] as string | undefined) ?? '', onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }) })

  const save = () => {
    const e: Errors = {}
    if (!f.nickname.trim()) e.nickname = 'กรอกชื่อเล่น'
    if (settings.requireGender && !f.gender) e.gender = 'เลือกเพศ (ร้านตั้งให้ต้องระบุ)'
    const digits = (f.phone ?? '').replace(/\D/g, '')
    if (f.phone?.trim() && (digits.length < 9 || digits.length > 10)) e.phone = 'เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก'
    if (f.email?.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'รูปแบบอีเมลไม่ถูกต้อง'
    setErrors(e)
    if (Object.keys(e).length) return

    // ช่องว่าง = ไม่ระบุ
    const clean = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || undefined : v])) as Form
    const { note, ...data } = clean
    const payload = { ...data, nickname: data.nickname! }
    if (customer) {
      const err = updateCustomer(customer.id, payload)
      if (err) return setErrors({ phone: err })
      onSaved?.(customer.id)
    } else {
      const res = addCustomer({ ...payload, notes: note ? [{ text: note, at: todayISO() }] : [] })
      if ('error' in res) return setErrors({ phone: res.error })
      onSaved?.(res.id)
    }
    onClose()
  }

  const err = (k: keyof Errors) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `cu-${k}-err` } : {})

  return (
    <Modal title={customer ? `แก้ไขข้อมูล ${customer.nickname}` : 'สร้างลูกค้า'} onClose={onClose} wide>
      <form
        className="contents"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="space-y-4 px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.nickname}>
              <FieldLabel htmlFor="cu-nickname"><LabelIcon icon={User} />ชื่อเล่น <span className="text-danger">*</span></FieldLabel>
              <Input id="cu-nickname" autoFocus {...text('nickname')} {...err('nickname')} />
              {errors.nickname && <FieldError id="cu-nickname-err">{errors.nickname}</FieldError>}
            </Field>
            <Field data-invalid={!!errors.phone}>
              <FieldLabel htmlFor="cu-phone"><LabelIcon icon={Phone} />เบอร์โทร</FieldLabel>
              <Input id="cu-phone" inputMode="tel" placeholder="08x-xxx-xxxx" {...text('phone')} {...err('phone')} />
              {errors.phone && <FieldError id="cu-phone-err">{errors.phone}</FieldError>}
            </Field>
          </div>

          {!customer && (
            <Field>
              <FieldLabel htmlFor="cu-note"><LabelIcon icon={HeartPulse} />ความต้องการพิเศษ</FieldLabel>
              <Input id="cu-note" placeholder="เช่น ปวดหลังล่าง, แพ้น้ำมันบางชนิด" {...text('note')} />
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-[auto_1fr_1fr]">
            <FieldSet>
              <FieldLegend variant="label" className="flex items-center gap-1.5"><LabelIcon icon={VenusAndMars} />เพศ{settings.requireGender && <span className="text-danger">*</span>}</FieldLegend>
              <ToggleGroup type="single" variant="chip" value={f.gender ?? ''} onValueChange={(v) => set({ gender: (v || undefined) as Gender | undefined })}>
                {(Object.keys(genderLabel) as Gender[]).map((g) => {
                  const Icon = genderIcon[g]
                  return (
                    <ToggleGroupItem key={g} value={g} className={`group relative size-10 p-0 ${genderTone[g]}`} aria-label={genderLabel[g]}>
                      {g === 'other' && f.gender !== 'other' ? (
                        // userSpaceOnUse: เส้นตรงในไอคอนไม่มีกรอบ ถ้าไล่สีตามกรอบเส้นจะหาย
                        <Icon className="size-5" stroke="url(#gender-rainbow)" aria-hidden>
                          <linearGradient id="gender-rainbow" gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="21" y2="21">
                            {RAINBOW.map((color, n) => <stop key={color} offset={n / (RAINBOW.length - 1)} stopColor={color} />)}
                          </linearGradient>
                        </Icon>
                      ) : (
                        <Icon className="size-5" aria-hidden />
                      )}
                      {/* tooltip ด้วย CSS — Radix Tooltip จะทับ data-state ของปุ่มเลือก */}
                      <span aria-hidden className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
                        {genderLabel[g]}
                      </span>
                    </ToggleGroupItem>
                  )
                })}
              </ToggleGroup>
              {errors.gender && <FieldError>{errors.gender}</FieldError>}
            </FieldSet>
            <PickOne id="cu-age" icon={Hourglass} label="ช่วงอายุ" value={f.ageRange} options={ageRanges} onChange={(ageRange) => set({ ageRange })} />
            <PickOne id="cu-nation" icon={Globe} label="สัญชาติ" value={f.nationality} options={pick(nationalities, f.nationality)} onChange={(nationality) => set({ nationality })} />
          </div>

          <button
            type="button"
            className="flex min-h-10 items-center gap-1.5 text-sm font-medium text-wood-800 hover:underline"
            aria-expanded={more}
            aria-controls="cu-more"
            onClick={() => setMore((m) => !m)}
          >
            <ChevronDown className={`size-4 transition-transform duration-150 ${more ? 'rotate-180' : ''}`} aria-hidden />
            ข้อมูลเพิ่มเติม (ชื่อจริง วันเกิด ที่อยู่ ฯลฯ)
          </button>

          {more && (
            <div id="cu-more" className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="cu-first"><LabelIcon icon={IdCard} />ชื่อจริง</FieldLabel>
                <Input id="cu-first" {...text('firstName')} />
              </Field>
              <Field>
                <FieldLabel htmlFor="cu-last"><LabelIcon icon={IdCard} />นามสกุล</FieldLabel>
                <Input id="cu-last" {...text('lastName')} />
              </Field>
              <Field>
                <FieldLabel htmlFor="cu-birthday"><LabelIcon icon={Cake} />วันเกิด</FieldLabel>
                <BirthdayPicker id="cu-birthday" value={f.birthday} onChange={(birthday) => set({ birthday, ageRange: ageFromBirthday(birthday) })} />
              </Field>
              <PickOne id="cu-job" icon={Briefcase} label="อาชีพ" value={f.occupation} options={pick(occupations, f.occupation)} onChange={(occupation) => set({ occupation })} />
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="cu-email"><LabelIcon icon={Mail} />อีเมล</FieldLabel>
                <Input id="cu-email" type="email" inputMode="email" {...text('email')} {...err('email')} />
                {errors.email && <FieldError id="cu-email-err">{errors.email}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor="cu-line"><LabelIcon icon={MessageCircle} />LINE ID</FieldLabel>
                <Input id="cu-line" {...text('lineId')} />
              </Field>
              <Field>
                <FieldLabel htmlFor="cu-tax"><LabelIcon icon={ReceiptText} />เลขประจำตัวผู้เสียภาษี</FieldLabel>
                <Input id="cu-tax" inputMode="numeric" {...text('taxId')} />
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="cu-address"><LabelIcon icon={MapPin} />ที่อยู่ (สำหรับออกใบกำกับภาษี)</FieldLabel>
                <Textarea id="cu-address" rows={2} {...text('address')} />
              </Field>
            </div>
          )}
        </div>

        <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">{customer ? <><Check /> บันทึก</> : <><UserPlus /> สร้างลูกค้า</>}</Button>
        </footer>
      </form>
    </Modal>
  )
}

function LabelIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon className="size-4 shrink-0 text-wood-600" aria-hidden />
}

function PickOne({ id, icon, label, value, options, onChange }: { id: string; icon: LucideIcon; label: string; value?: string; options: string[]; onChange: (v: string | undefined) => void }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}><LabelIcon icon={icon} />{label}</FieldLabel>
      <Select value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? undefined : v)}>
        <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>ไม่ระบุ</SelectItem>
          {options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    </Field>
  )
}

function BirthdayPicker({ id, value, onChange }: { id: string; value?: string; onChange: (iso: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" className="w-full justify-start bg-white font-normal">
          <CalendarDays className="text-wood-600" aria-hidden />
          {value ? thaiDateLong(value) : <span className="text-ink/45">เลือกวันเกิด</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={th}
          captionLayout="dropdown"
          className="[--cell-size:--spacing(10)]"
          // ปี พ.ศ. ในตัวเลือกปี
          formatters={{ formatYearDropdown: (y) => String(y.getFullYear() + 543) }}
          startMonth={new Date(1930, 0)}
          endMonth={THIS_MONTH}
          defaultMonth={value ? parseISO(value) : new Date(1990, 0)}
          selected={value ? parseISO(value) : undefined}
          onSelect={(d) => {
            if (d) onChange(toISODate(d))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
