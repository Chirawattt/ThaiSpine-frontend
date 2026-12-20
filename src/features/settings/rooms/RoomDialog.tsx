import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { roomColors } from '@/lib/room'
import { useStore } from '@/mock/store'
import type { Room } from '@/types'

/** สร้าง/แก้ห้อง: ชั้น ชื่อ รหัสย่อ สี ส่วนตัว สถานะ */
export function RoomDialog({ room, floorId, onClose }: { room?: Room; floorId?: string; onClose: () => void }) {
  const { floors, saveRoom } = useStore()
  const [floor, setFloor] = useState(room?.floorId ?? floorId ?? floors[0]?.id ?? '')
  const [name, setName] = useState(room?.name ?? '')
  const [code, setCode] = useState(room?.code ?? '')
  const [color, setColor] = useState(room?.color ?? '')
  const [priv, setPriv] = useState(room?.private ?? false)
  const [active, setActive] = useState(room?.active ?? true)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const e = { name: !name.trim() ? 'กรอกชื่อห้อง' : '', code: !code.trim() ? 'กรอกรหัสย่อห้อง' : '' }

  const save = async () => {
    setTried(true)
    setError('')
    if (e.name || e.code) return
    const err = await saveRoom({ id: room?.id ?? `r${Date.now()}`, floorId: floor, name, code, color, private: priv, active })
    if (err) return setError(err)
    toast.success(room ? 'บันทึกห้องแล้ว' : 'สร้างห้องแล้ว')
    onClose()
  }

  return (
    <Modal title={room ? `แก้ไข ${room.name}` : 'สร้างห้องนวด'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        <Field>
          <FieldLabel htmlFor="rm-floor">ชั้น <span className="text-danger">*</span></FieldLabel>
          <Select value={floor} onValueChange={setFloor}>
            <SelectTrigger id="rm-floor" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{floors.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={tried && !!e.name}>
            <FieldLabel htmlFor="rm-name">ชื่อห้อง <span className="text-danger">*</span></FieldLabel>
            <Input id="rm-name" autoFocus maxLength={30} value={name} onChange={(ev) => setName(ev.target.value)} aria-invalid={tried && !!e.name} />
            {tried && e.name && <FieldError>{e.name}</FieldError>}
          </Field>
          <Field data-invalid={tried && !!e.code}>
            <FieldLabel htmlFor="rm-code">รหัสย่อห้อง <span className="text-danger">*</span></FieldLabel>
            <Input id="rm-code" maxLength={8} value={code} onChange={(ev) => setCode(ev.target.value)} aria-invalid={tried && !!e.code} />
            {tried && e.code && <FieldError>{e.code}</FieldError>}
          </Field>
        </div>
        <Field>
          <FieldLabel>สี</FieldLabel>
          <div className="flex flex-wrap gap-2" role="group" aria-label="สีห้อง">
            <button type="button" aria-pressed={color === ''} onClick={() => setColor('')} className="h-8 rounded-full border border-wood-200 px-3 text-sm aria-pressed:border-wood-800 aria-pressed:bg-wood-100">ไม่ใส่สี</button>
            {roomColors.map((c) => (
              <button
                key={c.hex}
                type="button"
                aria-label={c.label}
                aria-pressed={color === c.hex}
                onClick={() => setColor(c.hex)}
                className="size-8 rounded-full border-2 border-white outline-2 outline-transparent aria-pressed:outline-wood-800"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
          <p className="text-sm text-ink/60">แสดงเป็นจุดสีหน้าชื่อเตียงในตารางคิวมุมมองตามเตียง</p>
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ห้องส่วนตัว</span>
            <span className="block text-sm text-ink/70">แสดงป้าย “ส่วนตัว” ที่ห้อง (ยังไม่มีผลกับการจอง)</span>
          </span>
          <Switch checked={priv} onCheckedChange={setPriv} aria-label="ห้องส่วนตัว" />
        </label>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิด = เตียงในห้องนี้ใช้จองไม่ได้ (ต้องไม่มีคิวล่วงหน้าค้าง)</span>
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
