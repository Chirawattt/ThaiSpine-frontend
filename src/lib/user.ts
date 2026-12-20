import type { Role, User } from '../types'
import { samePhone } from './customer'

export const roleLabel: Record<Role, string> = { owner: 'เจ้าของ', manager: 'ผู้จัดการ', staff: 'พนักงานทั่วไป' }
export const roles = Object.keys(roleLabel) as Role[]

/** สิทธิ์ของแต่ละประเภท (ตามต้นแบบ) — ใช้แสดงผลเท่านั้น ยังไม่ปิดกั้นอะไร */
export const permissions: { label: string; roles: Role[] }[] = [
  { label: 'ดูข้อมูลร้าน', roles: ['owner', 'manager', 'staff'] },
  { label: 'แก้ไขข้อมูลร้าน', roles: ['owner', 'manager'] },
  { label: 'ให้สิทธิ์', roles: ['owner'] },
]

export const PIN_LENGTH = 4

export type UserField = 'userId' | 'firstName' | 'lastName' | 'email' | 'phone' | 'password' | 'pin'

/** ตรวจข้อมูลผู้ใช้ทีละช่อง (ใช้ทั้งในฟอร์มและใน store) */
export function userErrors(u: User, all: User[]): Partial<Record<UserField, string>> {
  const e: Partial<Record<UserField, string>> = {}
  const others = all.filter((x) => x.id !== u.id)
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const phone = u.phone.replace(/[\s-]/g, '')

  if (!u.userId.trim()) e.userId = 'กรอก User ID'
  else if (/\s/.test(u.userId.trim())) e.userId = 'User ID ห้ามมีช่องว่าง'
  else if (others.some((x) => same(x.userId, u.userId))) e.userId = 'User ID นี้มีคนใช้แล้ว'
  if (!u.firstName.trim()) e.firstName = 'กรอกชื่อจริง'
  if (!u.lastName.trim()) e.lastName = 'กรอกนามสกุล'
  if (!u.email.trim()) e.email = 'กรอกอีเมล'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email.trim())) e.email = 'รูปแบบอีเมลไม่ถูกต้อง'
  else if (others.some((x) => same(x.email, u.email))) e.email = 'อีเมลนี้มีคนใช้แล้ว'
  if (!phone) e.phone = 'กรอกเบอร์โทร'
  else if (!/^0\d{8,9}$/.test(phone)) e.phone = 'เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0'
  else if (others.some((x) => samePhone(x.phone, phone))) e.phone = 'เบอร์นี้มีคนใช้แล้ว'
  if (!u.passwordSet) e.password = 'ตั้งรหัสผ่าน'
  if (!u.pinSet) e.pin = 'ตั้งรหัส PIN'
  return e
}

/** กันระบบล็อกตัวเอง — next = null คือลบ */
export function userGuard(old: User, next: User | null, all: User[], currentId: string): string | null {
  if (old.id === currentId && !next?.active) return 'ลบหรือพักงานตัวเองไม่ได้'
  const isOwner = (u: User | null) => !!u && u.active && u.role === 'owner'
  if (isOwner(old) && !isOwner(next) && !all.some((x) => x.id !== old.id && isOwner(x))) return 'ต้องมีเจ้าของที่ใช้งานอยู่อย่างน้อย 1 คน'
  return null
}

/** ตรวจรหัสที่กรอกใหม่ — ค่าจริงไม่ถูกเก็บ */
export function secretError(kind: 'password' | 'pin', value: string, confirm: string): string {
  if (kind === 'pin' && !new RegExp(`^\\d{${PIN_LENGTH}}$`).test(value)) return `PIN ต้องเป็นตัวเลข ${PIN_LENGTH} หลัก`
  if (kind === 'password' && value.length < 8) return 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว'
  return value === confirm ? '' : 'กรอกสองครั้งไม่ตรงกัน'
}

/** หาผู้ใช้จากช่องล็อกอิน (User ID / อีเมล / เบอร์โทร) — เฉพาะคนที่ใช้งานอยู่และตั้งรหัสผ่านแล้ว */
export function findLoginUser(identifier: string, all: User[]): User | undefined {
  const q = identifier.trim().toLowerCase()
  if (!q) return
  return all.find((u) => u.active && u.passwordSet && (u.userId.toLowerCase() === q || u.email.toLowerCase() === q || samePhone(u.phone, q)))
}

export function matchesUser(u: User, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const digits = q.replace(/[\s-]/g, '')
  return `${u.firstName} ${u.lastName} ${u.userId} ${u.email}`.toLowerCase().includes(q) || (/^\d+$/.test(digits) && u.phone.replace(/\D/g, '').includes(digits))
}
