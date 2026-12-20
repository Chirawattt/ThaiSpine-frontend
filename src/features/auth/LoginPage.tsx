import { useState, type ComponentType, type ReactNode } from 'react'
import { Eye, EyeOff, Lock, LogIn, UserRound } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useStore } from '@/mock/store'

export function LoginPage() {
  const { currentUserId, login } = useStore()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [show, setShow] = useState(false)
  const [failed, setFailed] = useState(false)

  // ล็อกอินอยู่แล้ว หรือเพิ่งล็อกอินสำเร็จ
  if (currentUserId) return <Navigate to="/" replace />

  const invalid = failed ? { 'aria-invalid': true, 'aria-describedby': 'login-error' } : {}
  const Toggle = show ? EyeOff : Eye

  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-6 py-10">
      <form
        className="w-full max-w-sm space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          setFailed(!login(identifier, password, remember))
        }}
      >
        <h1 className="sr-only">เข้าสู่ระบบ</h1>
        <img src="/logo-black.png" alt="ไทยสไพน์ นวดเพื่อสุขภาพ" width={420} height={233} className="mx-auto mb-8 h-auto w-60" />

        <Field>
          <FieldLabel htmlFor="login-id">เบอร์โทร / อีเมล / User ID</FieldLabel>
          <IconInput icon={UserRound}>
            <Input id="login-id" className="h-11 pl-10" autoComplete="username" autoCapitalize="none" autoFocus required value={identifier} onChange={(e) => { setIdentifier(e.target.value); setFailed(false) }} {...invalid} />
          </IconInput>
        </Field>

        <Field>
          <FieldLabel htmlFor="login-password">รหัสผ่าน</FieldLabel>
          <IconInput icon={Lock}>
            <Input id="login-password" type={show ? 'text' : 'password'} className="h-11 px-10" autoComplete="current-password" required value={password} onChange={(e) => { setPassword(e.target.value); setFailed(false) }} {...invalid} />
            <button
              type="button"
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-ink/55 hover:text-ink"
              aria-label="แสดงรหัสผ่าน"
              aria-pressed={show}
              onClick={() => setShow((v) => !v)}
            >
              <Toggle className="size-4.5" aria-hidden />
            </button>
          </IconInput>
        </Field>

        <label className="flex min-h-10 w-fit items-center gap-2.5 text-sm">
          <input type="checkbox" className="size-4 accent-wood-800" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          จดจำฉัน
        </label>

        {failed && <p id="login-error" role="alert" className="text-sm text-danger">ไม่พบผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง</p>}

        <Button type="submit" size="lg" className="w-full">
          <LogIn /> เข้าสู่ระบบ
        </Button>

        {import.meta.env.DEV && <p className="text-center text-sm text-ink/60">ต้นแบบ: User ID <b>nam</b> หรือ <b>owner</b> · รหัสผ่านใส่อะไรก็ได้</p>}
      </form>
    </main>
  )
}

/** ช่องกรอกที่มีไอคอนด้านซ้าย */
function IconInput({ icon: Icon, children }: { icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>; children: ReactNode }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-ink/55" aria-hidden />
      {children}
    </div>
  )
}
