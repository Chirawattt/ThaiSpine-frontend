import { Check, CircleCheck, ImageUp, KeyRound, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { readLogo } from '@/lib/channel'
import { permissions, roleLabel, roles, userErrors, type UserField } from '@/lib/user'
import { useStore, type Secrets } from '@/mock/store'
import type { Role, User } from '@/types'
import { PasswordDialog, PinDialog } from './SecretDialogs'

/** สร้าง/แก้ผู้มีสิทธิ์ */
export function UserDialog({ user, onClose }: { user?: User; onClose: () => void }) {
  const { users, saveUser } = useStore()
  const [u, setU] = useState<User>(() => user ?? { id: `u${Date.now()}`, userId: '', firstName: '', lastName: '', email: '', phone: '', role: 'staff', active: true, passwordSet: false, pinSet: false })
  const [secretOpen, setSecretOpen] = useState<'password' | 'pin' | null>(null)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const [secrets, setSecrets] = useState<Secrets>({})
  const [busy, setBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<User>) => setU((x) => ({ ...x, ...patch }))

  const errors: Partial<Record<UserField, string>> = tried ? userErrors(u, users) : {}

  const pick = async (f?: File) => {
    if (!f) return
    const r = await readLogo(f)
    if ('error' in r) return setPhotoError(r.error)
    setPhotoError('')
    set({ photo: r.url })
  }
  const save = async () => {
    setTried(true)
    setError('')
    if (Object.keys(userErrors(u, users)).length) return
    setBusy(true)
    const err = await saveUser(u, secrets)
    setBusy(false)
    if (err) return setError(err)
    toast.success(user ? 'บันทึกผู้ใช้แล้ว' : 'สร้างผู้ใช้แล้ว')
    onClose()
  }

  const text = (key: 'userId' | 'firstName' | 'lastName' | 'email' | 'phone', label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <Field data-invalid={!!errors[key]}>
      <FieldLabel htmlFor={`us-${key}`}>{label} <span className="text-danger">*</span></FieldLabel>
      <Input id={`us-${key}`} autoComplete="off" value={u[key]} onChange={(e) => set({ [key]: e.target.value })} aria-invalid={!!errors[key]} {...props} />
      {errors[key] && <FieldError>{errors[key]}</FieldError>}
    </Field>
  )

  const secret = (k: 'password' | 'pin', label: string, done: boolean) => (
    <Field data-invalid={!!errors[k]}>
      <FieldLabel>{label} <span className="text-danger">*</span></FieldLabel>
      <Button type="button" variant="outline" className="w-full" onClick={() => setSecretOpen(k)}>
        {done ? <><CircleCheck className="text-leaf-600" /> {label}: ตั้งแล้ว · เปลี่ยน</> : <><KeyRound /> ตั้ง{label}</>}
      </Button>
      {errors[k] && <FieldError>{errors[k]}</FieldError>}
    </Field>
  )

  return (
    <Modal title={user ? `แก้ไข ${user.firstName}` : 'สร้างผู้มีสิทธิ์'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void save() }}>
        <div className="flex items-center gap-4">
          <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-wood-50 text-xs text-ink/60">
            {u.photo ? <img src={u.photo} alt="" className="size-full object-cover" /> : 'ไม่มีรูป'}
          </div>
          <div className="space-y-2">
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()}><ImageUp /> อัปโหลดรูป</Button>
              <Button type="button" variant="outline" size="sm" disabled={!u.photo} onClick={() => set({ photo: undefined })}><Trash2 /> ลบรูป</Button>
            </div>
            {photoError ? <p role="alert" className="text-sm text-danger">{photoError}</p> : <p className="text-sm text-ink/60">ไฟล์รูปไม่เกิน 300 KB</p>}
          </div>
        </div>
        {text('userId', 'User ID', { maxLength: 30, autoFocus: true })}
        <div className="grid gap-4 sm:grid-cols-2">
          {text('firstName', 'ชื่อจริง', { maxLength: 40 })}
          {text('lastName', 'นามสกุล', { maxLength: 40 })}
          {text('email', 'อีเมล', { inputMode: 'email', maxLength: 80, placeholder: 'name@example.com' })}
          {text('phone', 'เบอร์โทรศัพท์', { inputMode: 'tel', maxLength: 12, placeholder: '08x-xxx-xxxx' })}
        </div>
        <Field>
          <FieldLabel htmlFor="us-role">สิทธิ์การเข้าใช้</FieldLabel>
          <Select value={u.role} onValueChange={(v) => set({ role: v as Role })}>
            <SelectTrigger id="us-role" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{roles.map((r) => <SelectItem key={r} value={r}>{roleLabel[r]}</SelectItem>)}</SelectContent>
          </Select>
          <ul className="flex flex-wrap gap-2" aria-label={`สิ่งที่${roleLabel[u.role]}ทำได้`}>
            {permissions.map((p) => {
              const yes = p.roles.includes(u.role)
              return (
                <li key={p.label} className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm ${yes ? 'bg-leaf-100 text-leaf-600' : 'border border-dashed border-wood-200 text-ink/60'}`}>
                  {yes ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
                  <span className="sr-only">{yes ? 'ได้: ' : 'ไม่ได้: '}</span>{p.label}
                </li>
              )
            })}
          </ul>
        </Field>
        {secret('password', 'รหัสผ่าน', u.passwordSet)}
        {secret('pin', 'รหัส PIN', u.pinSet)}
        <label className="relative flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิด = ย้ายไปกลุ่มพักงานหรือเลิกใช้งาน</span>
          </span>
          <Switch checked={u.active} onCheckedChange={(v) => set({ active: v })} aria-label="ใช้งาน" />
        </label>
        {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit" disabled={busy}>บันทึก</Button>
        </div>
      </form>
      {/* อยู่นอก <form> — submit ของ modal ซ้อนจะได้ไม่ลามไปบันทึกผู้ใช้ */}
      {secretOpen === 'password' && <PasswordDialog onClose={() => setSecretOpen(null)} onDone={(password) => { setSecrets((s) => ({ ...s, password })); set({ passwordSet: true }); setSecretOpen(null) }} />}
      {secretOpen === 'pin' && <PinDialog onClose={() => setSecretOpen(null)} onDone={(pin) => { setSecrets((s) => ({ ...s, pin })); set({ pinSet: true }); setSecretOpen(null) }} />}
    </Modal>
  )
}
