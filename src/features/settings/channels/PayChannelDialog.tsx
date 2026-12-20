import { ImageUp, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { banks, payKindLabel, readLogo } from '@/lib/channel'
import { useStore } from '@/mock/store'
import type { PayChannel } from '@/types'

type Method = PayChannel['method']

/** สร้าง/แก้ช่องทางย่อยของการรับเงิน: บัตร/อีวอลเล็ต = ชื่อ + โลโก้ · เงินโอน = บัญชีธนาคาร */
export function PayChannelDialog({ channel, method: initial, onClose }: { channel?: PayChannel; method?: Method; onClose: () => void }) {
  const { savePayChannel } = useStore()
  const [method, setMethod] = useState<Method>(channel?.method ?? initial ?? 'card')
  const [name, setName] = useState(channel?.name ?? '')
  const [logo, setLogo] = useState(channel?.logo ?? '')
  const [bank, setBank] = useState(channel?.bank ?? banks[0])
  const [accountName, setAccountName] = useState(channel?.accountName ?? '')
  const [accountNo, setAccountNo] = useState(channel?.accountNo ?? '')
  const [promptPay, setPromptPay] = useState(channel?.promptPay ?? '')
  const [active, setActive] = useState(channel?.active ?? true)
  const [error, setError] = useState('')
  const [logoError, setLogoError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const transfer = method === 'transfer'
  const nameLabel = method === 'card' ? 'ชื่อบัตรเครดิต' : 'ชื่อวอลเล็ต'

  const pick = async (f?: File) => {
    if (!f) return
    const r = await readLogo(f)
    if ('error' in r) return setLogoError(r.error)
    setLogoError('')
    setLogo(r.url)
  }
  const save = async () => {
    setError('')
    const err = await savePayChannel({ id: channel?.id ?? `pc${Date.now()}`, method, name, active, logo: transfer ? undefined : logo || undefined, bank, accountName, accountNo, promptPay })
    if (err) return setError(err)
    toast.success(channel ? 'บันทึกช่องทางรับเงินแล้ว' : 'สร้างช่องทางรับเงินแล้ว')
    onClose()
  }

  return (
    <Modal title={channel ? `แก้ไข ${channel.name}` : 'สร้างช่องทางการรับเงิน'} onClose={onClose}>
      <form className="space-y-4 px-5 py-4" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Field>
          <FieldLabel htmlFor="pc-method">ประเภท</FieldLabel>
          <Select value={method} onValueChange={(v) => { setMethod(v as Method); setError('') }} disabled={!!channel}>
            <SelectTrigger id="pc-method" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{(Object.keys(payKindLabel) as Method[]).map((m) => <SelectItem key={m} value={m}>{payKindLabel[m]}</SelectItem>)}</SelectContent>
          </Select>
        </Field>

        {transfer ? (
          <>
            <Field>
              <FieldLabel htmlFor="pc-bank">ธนาคาร <span className="text-danger">*</span></FieldLabel>
              <Select value={bank} onValueChange={setBank}>
                <SelectTrigger id="pc-bank" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{banks.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="pc-aname">ชื่อบัญชี</FieldLabel>
              <Input id="pc-aname" maxLength={60} value={accountName} onChange={(e) => setAccountName(e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="pc-ano">เลขที่บัญชี <span className="text-danger">*</span></FieldLabel>
                <Input id="pc-ano" inputMode="numeric" maxLength={20} value={accountNo} onChange={(e) => setAccountNo(e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="pc-pp">พร้อมเพย์</FieldLabel>
                <Input id="pc-pp" inputMode="numeric" maxLength={20} value={promptPay} onChange={(e) => setPromptPay(e.target.value)} />
              </Field>
            </div>
          </>
        ) : (
          <>
            <Field>
              <FieldLabel>โลโก้</FieldLabel>
              <div className="flex flex-wrap items-center gap-3">
                <div className="grid h-16 w-28 shrink-0 place-items-center rounded-lg border border-dashed border-wood-200 bg-wood-50 text-xs text-ink/60">
                  {logo ? <img src={logo} alt="" className="max-h-full max-w-full object-contain p-1" /> : 'ไม่มีโลโก้'}
                </div>
                <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
                <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()}><ImageUp /> อัปโหลดรูป</Button>
                <Button type="button" variant="outline" size="sm" disabled={!logo} onClick={() => setLogo('')}><Trash2 /> ลบรูป</Button>
              </div>
              {logoError ? <p role="alert" className="text-sm text-danger">{logoError}</p> : <p className="text-sm text-ink/60">ไฟล์รูปไม่เกิน 300 KB</p>}
            </Field>
            <Field data-invalid={!!error && !name.trim()}>
              <FieldLabel htmlFor="pc-name">{nameLabel} <span className="text-danger">*</span></FieldLabel>
              <Input id="pc-name" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
              {!!error && !name.trim() && <FieldError>{error}</FieldError>}
            </Field>
          </>
        )}

        <label className="flex items-center justify-between gap-4 rounded-lg border border-wood-100 p-3">
          <span>
            <span className="block font-medium">ใช้งาน</span>
            <span className="block text-sm text-ink/70">ปิด = ไม่ขึ้นให้เลือกตอนรับเงิน รายการที่เคยรับแล้วยังเห็นชื่อเดิม</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} aria-label="ใช้งาน" />
        </label>
        {error && (transfer || name.trim()) && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit">บันทึก</Button>
        </div>
      </form>
    </Modal>
  )
}
