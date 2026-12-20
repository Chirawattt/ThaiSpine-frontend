import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { kindName } from '@/lib/room'
import { useStore } from '@/mock/store'
import type { Bed, ResourceKind } from '@/types'
import { Choice } from '../SettingsShell'

/** สร้าง/แก้เตียง (หรือเก้าอี้): ห้อง ชื่อ รหัสย่อ ชนิด สถานะ */
export function BedDialog({ bed, roomId, onClose }: { bed?: Bed; roomId?: string; onClose: () => void }) {
  const { floors, rooms, saveBed } = useStore()
  const [room, setRoom] = useState(bed?.roomId ?? roomId ?? rooms[0]?.id ?? '')
  const [name, setName] = useState(bed?.name ?? '')
  const [code, setCode] = useState(bed?.code ?? '')
  const [kind, setKind] = useState<ResourceKind>(bed?.kind ?? 'bed')
  const [active, setActive] = useState(bed?.active ?? true)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState('')
  const e = { room: room ? '' : 'เลือกห้อง (สร้างห้องก่อน)', name: !name.trim() ? 'กรอกชื่อเตียง' : '', code: !code.trim() ? 'กรอกรหัสย่อเตียง' : '' }

  const save = async () => {
    setTried(true)
    setError('')
    if (e.room || e.name || e.code) return
    const err = await saveBed({ id: bed?.id ?? `b${Date.now()}`, roomId: room, name, code, kind, active })
    if (err) return setError(err)
    toast.success(bed ? 'บันทึกเตียงแล้ว' : 'สร้างเตียงแล้ว')
    onClose()
  }

  return (
    <Modal title={bed ? `แก้ไข ${bed.name}` : 'สร้างเตียง'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(ev) => { ev.preventDefault(); save() }}>
        <Field data-invalid={tried && !!e.room}>
          <FieldLabel htmlFor="bd-room">ห้องนวด <span className="text-danger">*</span></FieldLabel>
          <Select value={room} onValueChange={setRoom}>
            <SelectTrigger id="bd-room" className="w-full"><SelectValue placeholder="เลือกห้อง" /></SelectTrigger>
            <SelectContent>{rooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name} · {floors.find((f) => f.id === r.floorId)?.name}</SelectItem>)}</SelectContent>
          </Select>
          {tried && e.room && <FieldError>{e.room}</FieldError>}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={tried && !!e.name}>
            <FieldLabel htmlFor="bd-name">ชื่อเตียง <span className="text-danger">*</span></FieldLabel>
            <Input id="bd-name" autoFocus maxLength={20} value={name} onChange={(ev) => setName(ev.target.value)} aria-invalid={tried && !!e.name} />
            {tried && e.name && <FieldError>{e.name}</FieldError>}
          </Field>
          <Field data-invalid={tried && !!e.code}>
            <FieldLabel htmlFor="bd-code">รหัสย่อเตียง <span className="text-danger">*</span></FieldLabel>
            <Input id="bd-code" maxLength={8} value={code} onChange={(ev) => setCode(ev.target.value)} aria-invalid={tried && !!e.code} />
            {tried && e.code && <FieldError>{e.code}</FieldError>}
          </Field>
        </div>
        <Field>
          <FieldLabel>ชนิด</FieldLabel>
          <Choice label="ชนิด" value={kind} onChange={setKind} options={(['bed', 'chair'] as const).map((k) => ({ value: k, label: kindName(k) }))} />
          <p className="text-sm text-ink/60">บริการเลือกได้ว่าใช้เตียงหรือเก้าอี้ (ตั้งที่หน้าบริการ) เช่น นวดเท้าใช้เก้าอี้</p>
        </Field>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิด = ไม่ขึ้นให้เลือกตอนจอง/ย้ายคิว แต่ออเดอร์เก่ายังเห็นชื่อ</span>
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
