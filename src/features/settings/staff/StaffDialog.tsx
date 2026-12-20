import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { genderLabel } from '@/lib/customer'
import { allDays, weekdayLabels } from '@/lib/staff'
import { useStore } from '@/mock/store'
import type { Gender, Scope, Staff } from '@/types'
import { ScopeField } from '../packages/ScopeField'

const NONE = '__none'

/** สร้าง/แก้หมอนวด — ประเภทที่ยังไม่มีให้สร้างจากปุ่ม "สร้างหมอนวด › ประเภทหมอนวด" ก่อน */
export function StaffDialog({ staff, typeId, onClose }: { staff?: Staff; typeId?: string; onClose: () => void }) {
  const { staff: all, staffTypes, serviceGroups, services, saveStaff } = useStore()
  const [nickname, setNickname] = useState(staff?.nickname ?? '')
  const [firstName, setFirstName] = useState(staff?.firstName ?? '')
  const [lastName, setLastName] = useState(staff?.lastName ?? '')
  const [email, setEmail] = useState(staff?.email ?? '')
  const [phone, setPhone] = useState(staff?.phone ?? '')
  const [gender, setGender] = useState<Gender | typeof NONE>(staff?.gender ?? NONE)
  const [type, setType] = useState(staff?.typeId ?? typeId ?? staffTypes[0]?.id ?? '')
  const [days, setDays] = useState((staff?.workDays ?? allDays).map(String))
  const [skills, setSkills] = useState<Scope>(staff?.serviceIds ? { mode: 'some', ids: staff.serviceIds } : { mode: 'all', ids: [] })
  const [active, setActive] = useState(staff?.active ?? true)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')

  const groups = serviceGroups.map((g) => ({ id: g.id, name: g.name, items: services.filter((s) => s.groupId === g.id && (s.active || skills.ids.includes(s.id))) }))
  const skillIds = skills.ids.filter((id) => groups.some((g) => g.items.some((s) => s.id === id)))
  const digits = phone.replace(/\D/g, '')
  const e = {
    nickname: !nickname.trim() ? 'กรอกชื่อเล่น' : all.some((x) => x.id !== staff?.id && x.nickname === nickname.trim()) ? 'มีหมอชื่อเล่นนี้แล้ว' : '',
    email: email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'รูปแบบอีเมลไม่ถูกต้อง' : '',
    phone: phone.trim() && (digits.length < 9 || digits.length > 10) ? 'เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก' : '',
    days: days.length ? '' : 'เลือกวันทำงานอย่างน้อย 1 วัน',
    skills: skills.mode === 'some' && !skillIds.length ? 'เลือกบริการอย่างน้อย 1 อย่าง' : '',
  }
  const show = (m: string) => (tried ? m : '')

  const save = async () => {
    setTried(true)
    setError('')
    if (Object.values(e).some(Boolean)) return
    const err = await saveStaff({
      id: staff?.id ?? `s${Date.now()}`,
      nickname: nickname.trim(),
      typeId: type,
      working: staff?.working ?? false,
      queuePos: staff?.queuePos ?? null,
      photo: staff?.photo,
      firstName: firstName.trim() || undefined,
      lastName: lastName.trim() || undefined,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      gender: gender === NONE ? undefined : gender,
      workDays: days.map(Number).sort(),
      serviceIds: skills.mode === 'some' ? skillIds : undefined,
      active,
    })
    if (err) return setError(err)
    toast.success(staff ? 'บันทึกหมอนวดแล้ว' : 'สร้างหมอนวดแล้ว')
    onClose()
  }

  const field = (id: string, label: string, v: string, set: (s: string) => void, err: string, extra?: { required?: boolean; max?: number; mode?: 'tel' | 'email'; counter?: boolean }) => (
    <Field data-invalid={!!show(err)}>
      <FieldLabel htmlFor={id}>{label}{extra?.required && <span className="text-danger"> *</span>}{extra?.max && <span className="ml-auto text-sm font-normal text-ink/50">{v.length}/{extra.max}</span>}</FieldLabel>
      <Input id={id} inputMode={extra?.mode} maxLength={extra?.max} autoFocus={id === 'sf-nick'} value={v} onChange={(ev) => set(ev.target.value)} aria-invalid={!!show(err)} />
      {show(err) && <FieldError>{err}</FieldError>}
    </Field>
  )

  return (
    <Modal title={staff ? `แก้ไข ${staff.nickname}` : 'สร้างหมอนวด'} onClose={onClose} wide>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('sf-nick', 'ชื่อเล่น', nickname, setNickname, e.nickname, { required: true, max: 20 })}
          <Field>
            <FieldLabel htmlFor="sf-type">ประเภทหมอนวด <span className="text-danger">*</span></FieldLabel>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger id="sf-type" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{staffTypes.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          {field('sf-first', 'ชื่อจริง', firstName, setFirstName, '')}
          {field('sf-last', 'นามสกุล', lastName, setLastName, '')}
          {field('sf-email', 'อีเมล', email, setEmail, e.email, { mode: 'email' })}
          {field('sf-phone', 'เบอร์โทรศัพท์', phone, setPhone, e.phone, { mode: 'tel' })}
          <Field>
            <FieldLabel htmlFor="sf-gender">เพศ</FieldLabel>
            <Select value={gender} onValueChange={(v) => setGender(v as Gender | typeof NONE)}>
              <SelectTrigger id="sf-gender" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>ไม่ระบุ</SelectItem>
                {Object.entries(genderLabel).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field data-invalid={!!show(e.days)}>
          <FieldLabel>วันทำงาน</FieldLabel>
          <ToggleGroup type="multiple" variant="chip" className="flex-wrap" aria-label="วันทำงาน" value={days} onValueChange={setDays}>
            {weekdayLabels.map((l, i) => <ToggleGroupItem key={l} value={String(i)}>{l}</ToggleGroupItem>)}
          </ToggleGroup>
          <p className="text-sm text-ink/60">ตารางคิววันอื่นแสดงหมอเฉพาะวันทำงาน (วันนี้ดูจากหน้าเข้างาน)</p>
          {show(e.days) && <FieldError>{e.days}</FieldError>}
        </Field>

        <ScopeField label="บริการที่ทำได้" modes={['all', 'some']} groups={groups} value={skills} onChange={setSkills} error={show(e.skills)} />

        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิด = พักงานหรือเลิกจ้าง ไม่ขึ้นตารางคิว หน้าเข้างาน และตอนจอง แต่ยังมีประวัติและค่ามือค้างได้</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} aria-label="ใช้งาน" />
        </label>

        {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">บันทึก</Button>
        </div>
      </form>
    </Modal>
  )
}
