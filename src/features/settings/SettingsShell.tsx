import type { ComponentType, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const seg = 'px-3.5 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900'

/** กรอบหน้าตั้งค่า: หัวเรื่อง + เนื้อหาเลื่อนได้ + แถบบันทึกติดล่าง */
export function SettingsShell({ title, lead, dirty, canSave = true, onSave, onReset, children }: { title?: string; lead?: ReactNode; dirty: boolean; canSave?: boolean; onSave: () => void; onReset: () => void; children: ReactNode }) {
  return (
    <form
      className="flex h-full min-w-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        if (dirty && canSave) onSave()
      }}
    >
      <div className="relative min-h-0 flex-1 overflow-auto p-5">
        {title && <h1 className="mb-4 text-2xl font-semibold">{title}</h1>}
        {lead}
        {children}
      </div>
      <footer className="flex items-center justify-end gap-3 border-t border-wood-100 bg-white px-5 py-3">
        {dirty && <span className="mr-auto text-sm text-ink/70">มีการแก้ไขที่ยังไม่บันทึก</span>}
        <Button type="button" variant="outline" disabled={!dirty} onClick={onReset}>ยกเลิกการแก้ไข</Button>
        <Button type="submit" disabled={!dirty || !canSave}>บันทึก</Button>
      </footer>
    </form>
  )
}

/** แท็บของหน้า (ปุ่มกลุ่มเลือกได้ทีละอัน) */
export function Tabs<T extends string>({ value, onChange, tabs, className = 'mb-4' }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; icon?: ComponentType }[]; className?: string }) {
  return (
    <ToggleGroup type="single" variant="outline" spacing={0} value={value} onValueChange={(v) => v && onChange(v as T)} aria-label="หมวดตั้งค่า" className={className}>
      {tabs.map((t) => <ToggleGroupItem key={t.value} value={t.value} className={seg}>{t.icon && <t.icon />}{t.label}</ToggleGroupItem>)}
    </ToggleGroup>
  )
}

/** ตัวเลือกให้เลือกอันเดียว (2–3 ข้อ) */
export function Choice<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <ToggleGroup type="single" variant="outline" spacing={0} value={value} onValueChange={(v) => v && onChange(v as T)} aria-label={label}>
      {options.map((o) => <ToggleGroupItem key={o.value} value={o.value} className={seg}>{o.label}</ToggleGroupItem>)}
    </ToggleGroup>
  )
}

export function Section({ title, hint, icon: Icon, children }: { title: string; hint?: string; icon?: ComponentType<{ className?: string }>; children: ReactNode }) {
  return (
    <section className="space-y-2.5 border-b border-wood-100 py-5 first:pt-0 last:border-0 last:pb-0">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">{Icon && <Icon className="size-5 text-wood-800" />}{title}</h2>
        {hint && <p className="text-sm text-ink/70">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

export const Card = ({ children }: { children: ReactNode }) => (
  <div className="max-w-3xl rounded-xl border border-wood-100 bg-white p-5">{children}</div>
)

/** การ์ดหนึ่งหมวด: หัวการ์ด + เนื้อหาแต่ละข้อคั่นด้วยเส้น */
export function Group({ title, icon: Icon, className = '', children }: { title: string; icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>; className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-xl border border-wood-200 bg-white ${className}`}>
      <h2 className="flex items-center gap-2 border-b border-wood-100 px-5 py-3 font-semibold">
        <Icon className="size-5 text-wood-800" aria-hidden />
        {title}
      </h2>
      <div className="divide-y divide-wood-100 px-5">{children}</div>
    </section>
  )
}
