import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { optionLabel } from '@/lib/customer'
import { useStore } from '@/mock/store'
import type { CustomerOption, OptionKind } from '@/types'

/** สร้าง/แก้สัญชาติหรืออาชีพ: ชื่อ + สถานะ */
export function OptionDialog({ kind, option, onClose }: { kind: OptionKind; option?: CustomerOption; onClose: () => void }) {
  const { saveCustomerOption } = useStore()
  const label = optionLabel[kind]
  const [name, setName] = useState(option?.name ?? '')
  const [active, setActive] = useState(option?.active ?? true)
  const [error, setError] = useState('')

  const save = async () => {
    const err = await saveCustomerOption(kind, { id: option?.id ?? `${kind.slice(0, 2)}${Date.now()}`, name, active })
    if (err) return setError(err)
    toast.success(option ? `บันทึก${label}แล้ว` : `สร้าง${label}แล้ว`)
    onClose()
  }

  return (
    <Modal title={option ? `แก้ไข${label}` : `สร้าง${label}`} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="op-name">{label} <span className="text-danger">*</span></FieldLabel>
          <Input id="op-name" autoFocus maxLength={40} value={name} onChange={(e) => { setName(e.target.value); setError('') }} aria-invalid={!!error} />
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิด = ไม่ขึ้นให้เลือกตอนบันทึกลูกค้า แต่ลูกค้าเดิมที่ใช้ค่านี้ยังเห็นค่าเดิม</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} aria-label="ใช้งาน" />
        </label>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">บันทึก</Button>
        </div>
      </form>
    </Modal>
  )
}
