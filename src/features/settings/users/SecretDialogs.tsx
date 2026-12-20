import { CircleCheck, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PIN_LENGTH, secretError } from '@/lib/user'

// ค่าที่กรอกส่งกลับให้ฟอร์มผู้ใช้ เก็บไว้จนกดบันทึกเท่านั้น
interface Props { onDone: (value: string) => void; onClose: () => void }

export function PasswordDialog({ onDone, onClose }: Props) {
  const [value, setValue] = useState('')
  const [confirm, setConfirm] = useState('')
  const [shown, setShown] = useState<Record<string, boolean>>({})
  const long = value.length >= 8
  const mismatch = confirm !== '' && value !== confirm
  const ok = !secretError('password', value, confirm)

  const input = (id: string, label: string, v: string, set: (v: string) => void, invalid = false) => (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Input id={id} className="pr-11" type={shown[id] ? 'text' : 'password'} autoComplete="new-password" maxLength={64} value={v} onChange={(e) => set(e.target.value)} aria-invalid={invalid} />
        <Button type="button" variant="ghost" size="icon" className="absolute top-1/2 right-0.5 -translate-y-1/2 text-ink/60" aria-pressed={!!shown[id]} aria-label={`แสดง${label}`} onClick={() => setShown((s) => ({ ...s, [id]: !s[id] }))}>
          {shown[id] ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {invalid && <FieldError>กรอกสองครั้งไม่ตรงกัน</FieldError>}
    </Field>
  )

  return (
    <Modal title="ตั้งรหัสผ่านใหม่" onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(e) => { e.preventDefault(); if (ok) onDone(value) }}>
        {input('pw-new', 'รหัสผ่านใหม่', value, setValue)}
        {input('pw-confirm', 'ยืนยันรหัส', confirm, setConfirm, mismatch)}
        <div>
          <p className="text-sm font-medium">ข้อกำหนด</p>
          <p className={`mt-1 flex items-center gap-2 text-sm ${long ? 'text-leaf-600' : 'text-ink/60'}`}>
            <CircleCheck className="size-4 shrink-0" aria-hidden /> มีความยาวอย่างน้อย 8 ตัวอักษร<span className="sr-only">{long ? ' (ครบแล้ว)' : ' (ยังไม่ครบ)'}</span>
          </p>
        </div>
        <Button type="submit" className="w-full" disabled={!ok}>อัปเดตรหัสผ่าน</Button>
      </form>
    </Modal>
  )
}

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'C']

export function PinDialog({ onDone, onClose }: Props) {
  // กรอกรอบแรกครบ → กรอกซ้ำเพื่อยืนยัน กันตั้ง PIN ผิดโดยไม่รู้ตัว
  const [first, setFirst] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  const press = (k: string) => {
    if (k === 'C') return setPin('')
    const next = pin + k
    setError('')
    if (next.length < PIN_LENGTH) return setPin(next)
    setPin('')
    if (!first) return setFirst(next)
    const err = secretError('pin', first, next)
    if (!err) return onDone(next)
    setFirst('')
    setError(err)
  }

  return (
    <Modal title={first ? 'ยืนยันรหัส PIN' : 'ตั้งรหัส PIN ใหม่'} onClose={onClose}>
      <div
        className="space-y-4 px-5 py-4"
        onKeyDown={(e) => {
          if (/^\d$/.test(e.key)) press(e.key)
          else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1))
        }}
      >
        <div className="flex justify-center gap-2" role="status" aria-label={`กรอกแล้ว ${pin.length} จาก ${PIN_LENGTH} หลัก`}>
          {Array.from({ length: PIN_LENGTH }, (_, i) => (
            <span key={i} className={`grid size-14 place-items-center rounded-lg border ${i === pin.length ? 'border-wood-800' : 'border-wood-200'}`}>
              {i < pin.length && <span className="size-3 rounded-full bg-wood-900" />}
            </span>
          ))}
        </div>
        {error ? <p role="alert" className="text-center text-sm text-danger">{error}</p> : <p className="text-center text-sm text-ink/60">{first ? 'กรอกรหัสเดิมอีกครั้ง' : `ตัวเลข ${PIN_LENGTH} หลัก`}</p>}
        <div className="mx-auto grid w-fit grid-cols-3 gap-3">
          {keys.map((k) => (k ? (
            <Button key={k} type="button" variant="outline" className="size-14 rounded-full text-xl" aria-label={k === 'C' ? 'ล้างรหัส' : k} onClick={() => press(k)}>{k}</Button>
          ) : <span key="gap" />))}
        </div>
        <Button type="button" variant="outline" className="w-full" onClick={onClose}>ยกเลิก</Button>
      </div>
    </Modal>
  )
}
