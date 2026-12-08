import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Modal } from '../../components/Modal'
import { baht, toSatang } from '../../lib/format'
import { useStore } from '../../mock/store'

export function OpenShiftModal() {
  const { lastClose, openShift, cancelShiftPrompt } = useStore()
  const [counted, setCounted] = useState('')
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState(false)
  const diff = toSatang(counted) - lastClose

  return (
    <Modal title="เปิดกะแคชเชียร์" onClose={cancelShiftPrompt}>
      <div className="space-y-4 px-5 py-4">
        <p className="text-sm text-ink/70">นับเงินในลิ้นชักก่อนเริ่มรับเงิน ระบบจะเทียบกับยอดปิดกะครั้งก่อน</p>
        <dl className="grid grid-cols-2 gap-3 rounded-xl bg-wood-50 p-4 text-sm">
          <dt className="text-ink/60">ยอดปิดกะครั้งก่อน</dt>
          <dd className="text-right font-medium">฿{baht(lastClose)}</dd>
          <dt className="text-ink/60">ส่วนต่าง</dt>
          <dd className={`text-right font-semibold ${counted === '' ? 'text-ink/40' : diff === 0 ? 'text-leaf-600' : 'text-danger'}`}>
            {counted === '' ? '—' : `${diff > 0 ? '+' : ''}${baht(diff)}`}
          </dd>
        </dl>
        <Field>
          <FieldLabel htmlFor="shift-counted">เงินที่นับได้ (บาท)</FieldLabel>
          <Input id="shift-counted" className="h-11 text-lg md:text-lg" inputMode="decimal" autoFocus value={counted} disabled={confirming} onChange={(e) => setCounted(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="shift-note">หมายเหตุ {diff !== 0 && counted !== '' && <span className="text-danger">(ควรระบุเมื่อยอดไม่ตรง)</span>}</FieldLabel>
          <Input id="shift-note" maxLength={100} value={note} disabled={confirming} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
        {confirming ? (
          <>
            <span className="mr-auto self-center text-sm">เปิดกะด้วยเงิน ฿{baht(toSatang(counted))} ใช่ไหม</span>
            <Button variant="outline" onClick={() => setConfirming(false)}>แก้ไข</Button>
            <Button onClick={() => openShift(toSatang(counted))}>ยืนยันเปิดกะ</Button>
          </>
        ) : (
          <Button disabled={counted === ''} onClick={() => setConfirming(true)}>เปิดกะ</Button>
        )}
      </footer>
    </Modal>
  )
}
