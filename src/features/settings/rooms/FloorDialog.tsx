import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useStore } from '@/mock/store'
import type { Floor } from '@/types'

/** สร้าง/แก้ชั้น: ชื่อ + สถานะ (ย้ายห้องเข้า-ออกชั้นทำที่ฟอร์มห้อง) */
export function FloorDialog({ floor, onClose }: { floor?: Floor; onClose: () => void }) {
  const { saveFloor } = useStore()
  const [name, setName] = useState(floor?.name ?? '')
  const [active, setActive] = useState(floor?.active ?? true)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const nameErr = !name.trim() ? 'กรอกชื่อชั้น' : ''

  const save = async () => {
    setTried(true)
    setError('')
    if (nameErr) return
    const err = await saveFloor({ id: floor?.id ?? `f${Date.now()}`, name, active })
    if (err) return setError(err)
    toast.success(floor ? 'บันทึกชั้นแล้ว' : 'สร้างชั้นแล้ว')
    onClose()
  }

  return (
    <Modal title={floor ? `แก้ไข ${floor.name}` : 'สร้างชั้น'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Field data-invalid={tried && !!nameErr}>
          <FieldLabel htmlFor="fl-name">ชื่อชั้น <span className="text-danger">*</span></FieldLabel>
          <Input id="fl-name" autoFocus maxLength={30} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={tried && !!nameErr} />
          {tried && nameErr && <FieldError>{nameErr}</FieldError>}
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิด = เตียงทุกห้องในชั้นนี้ใช้จองไม่ได้ (ต้องไม่มีคิวล่วงหน้าค้าง)</span>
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
