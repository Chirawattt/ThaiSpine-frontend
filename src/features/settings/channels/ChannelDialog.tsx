import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useStore } from '@/mock/store'
import type { Channel } from '@/types'

/** สร้าง/แก้ช่องทางการจอง: ประเภท (Booking/Agency) ชื่อ สถานะ + เอเจนซี่: ค่าคอมมิชชัน วันที่จ่าย */
export function ChannelDialog({ channel, kind: initialKind, onClose }: { channel?: Channel; kind?: 'booking' | 'agency'; onClose: () => void }) {
  const { saveChannel } = useStore()
  const [kind, setKind] = useState<'booking' | 'agency'>((channel?.kind as 'booking' | 'agency' | undefined) ?? initialKind ?? 'booking')
  const [name, setName] = useState(channel?.name ?? '')
  const [commission, setCommission] = useState(channel?.commission != null ? String(channel.commission) : '')
  const [payDay, setPayDay] = useState<number | undefined>(channel?.payDay)
  const [active, setActive] = useState(channel?.active ?? true)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const nameErr = !name.trim() ? 'กรอกชื่อช่องทางการจอง' : ''
  const comNum = commission.trim() === '' ? undefined : Number(commission)
  const comErr = kind === 'agency' && comNum != null && (!Number.isFinite(comNum) || comNum < 0 || comNum > 100) ? 'ค่าคอมมิชชันต้องอยู่ระหว่าง 0–100' : ''

  const save = async () => {
    setTried(true)
    setError('')
    if (nameErr || comErr) return
    const err = await saveChannel({ id: channel?.id ?? `ch${Date.now()}`, kind, name, active, commission: comNum, payDay })
    if (err) return setError(err)
    toast.success(channel ? 'บันทึกช่องทางการจองแล้ว' : 'สร้างช่องทางการจองแล้ว')
    onClose()
  }

  return (
    <Modal title={channel ? `แก้ไข ${channel.name}` : 'สร้างช่องทางการจอง'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Field>
          <FieldLabel htmlFor="ch-kind">ประเภทการจอง</FieldLabel>
          <Select value={kind} onValueChange={(v) => setKind(v as 'booking' | 'agency')} disabled={!!channel}>
            <SelectTrigger id="ch-kind" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="booking">Booking</SelectItem><SelectItem value="agency">Agency</SelectItem></SelectContent>
          </Select>
        </Field>
        <Field data-invalid={tried && !!nameErr}>
          <FieldLabel htmlFor="ch-name">ช่องทางการจอง <span className="text-danger">*</span></FieldLabel>
          <Input id="ch-name" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={tried && !!nameErr} />
          {tried && nameErr && <FieldError>{nameErr}</FieldError>}
        </Field>
        {kind === 'agency' && (
          <>
            <Field data-invalid={!!comErr}>
              <FieldLabel htmlFor="ch-com">ค่าคอมเอเจนซี่ (%)</FieldLabel>
              <Input id="ch-com" inputMode="decimal" value={commission} onChange={(e) => setCommission(e.target.value)} aria-invalid={!!comErr} />
              {comErr && <FieldError>{comErr}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>วันที่จ่าย</FieldLabel>
              <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="วันที่จ่ายของเดือน">
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <button key={d} type="button" aria-pressed={payDay === d} onClick={() => setPayDay(payDay === d ? undefined : d)} className="h-9 rounded-md border border-wood-100 text-sm tabular-nums hover:bg-wood-50 aria-pressed:border-wood-800 aria-pressed:bg-wood-100 aria-pressed:font-semibold">{d}</button>
                ))}
              </div>
              <p className="text-sm text-ink/60">เก็บไว้เป็นข้อมูลของร้าน ยังไม่มีรายงานคำนวณจากค่านี้</p>
            </Field>
          </>
        )}
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิด = ไม่ขึ้นให้เลือกตอนจองใหม่ ออเดอร์เก่ายังเห็นชื่อเดิม</span>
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
