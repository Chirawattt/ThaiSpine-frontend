import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { toSatang } from '@/lib/format'
import { useStore } from '@/mock/store'
import type { StaffType } from '@/types'

const money = (t: string) => (!t.trim() ? 'ใส่จำนวนเงิน (ไม่มีให้ใส่ 0)' : /^\d+(\.\d{1,2})?$/.test(t.trim()) ? '' : 'ใส่ตัวเลขตั้งแต่ 0 ขึ้นไป')

/** สร้าง/แก้ประเภทหมอนวด: ชื่อ + ค่ารีเควสต่อครั้ง + ประกันมือต่อวัน */
export function StaffTypeDialog({ type, onClose }: { type?: StaffType; onClose: () => void }) {
  const { staffTypes, saveStaffType } = useStore()
  const [name, setName] = useState(type?.name ?? '')
  const [fee, setFee] = useState(type ? String(type.requestFee / 100) : '0')
  const [guarantee, setGuarantee] = useState(type ? String(type.guarantee / 100) : '0')
  const [tried, setTried] = useState(false)
  const e = {
    name: !name.trim() ? 'ใส่ชื่อประเภท' : staffTypes.some((x) => x.id !== type?.id && x.name === name.trim()) ? 'มีประเภทชื่อนี้แล้ว' : '',
    fee: money(fee),
    guarantee: money(guarantee),
  }
  const show = (m: string) => (tried ? m : '')
  const save = async () => {
    setTried(true)
    if (Object.values(e).some(Boolean)) return
    const err = await saveStaffType({ id: type?.id ?? `st${Date.now()}`, name: name.trim(), requestFee: toSatang(fee), guarantee: toSatang(guarantee) })
    if (err) return void toast.error(err)
    toast.success(type ? 'บันทึกประเภทแล้ว' : 'สร้างประเภทแล้ว')
    onClose()
  }
  const money$ = (id: string, label: string, hint: string, v: string, set: (s: string) => void, err: string, unit: string) => (
    <Field data-invalid={!!show(err)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input id={id} inputMode="decimal" value={v} onChange={(ev) => set(ev.target.value)} aria-invalid={!!show(err)} />
        <span className="shrink-0 text-ink/70">{unit}</span>
      </div>
      {!show(err) && <p className="text-sm text-ink/60">{hint}</p>}
      {show(err) && <FieldError>{err}</FieldError>}
    </Field>
  )

  return (
    <Modal title={type ? `แก้ไขประเภท ${type.name}` : 'สร้างประเภทหมอนวด'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        <Field data-invalid={!!show(e.name)}>
          <FieldLabel htmlFor="st-name">ประเภทหมอนวด <span className="text-danger">*</span></FieldLabel>
          <Input id="st-name" autoFocus maxLength={20} value={name} onChange={(ev) => setName(ev.target.value)} aria-invalid={!!show(e.name)} />
          {show(e.name) && <FieldError>{e.name}</FieldError>}
        </Field>
        {money$('st-fee', 'เงินค่ารีเควสหมอนวด', 'จ่ายเพิ่มให้หมอทุกครั้งที่ลูกค้าขอหมอคนนี้ (บวกในค่ามือ ไม่คิดเงินลูกค้าเพิ่ม)', fee, setFee, e.fee, 'บาท/ครั้ง')}
        {money$('st-guarantee', 'เงินประกันมือหมอนวด', 'ค่ามือขั้นต่ำต่อวันที่มีงาน ถ้าค่ามือรวมไม่ถึง ระบบเติมส่วนต่างให้', guarantee, setGuarantee, e.guarantee, 'บาท/วัน')}
        <p className="rounded-lg bg-honey-100 px-3 py-2 text-sm">แก้ตัวเลขแล้วมีผลกับค่ามือทุกวันที่ยังไม่ได้เคลียร์ รวมวันก่อนหน้า</p>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">บันทึก</Button>
        </div>
      </form>
    </Modal>
  )
}
