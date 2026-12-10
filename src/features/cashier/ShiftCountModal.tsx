import { Check, CircleCheck, Lock, LockOpen, TriangleAlert, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Modal } from '../../components/Modal'
import { baht, toSatang } from '../../lib/format'

const text = {
  open: { title: 'เปิดกะแคชเชียร์', hint: 'นับเงินในลิ้นชักก่อนเริ่มรับเงิน ระบบจะเทียบกับยอดปิดกะครั้งก่อน', expected: 'ยอดปิดกะครั้งก่อน', ok: 'เปิดกะ', confirm: 'ยืนยันเปิดกะ', verb: 'เปิด' },
  close: { title: 'ปิดกะแคชเชียร์', hint: 'นับเงินในลิ้นชักก่อนปิดกะ ระบบจะเทียบกับยอดที่ควรมีตามรายการเงินเข้า/ออก', expected: 'ยอดที่ควรมีในลิ้นชัก', ok: 'ปิดกะ', confirm: 'ยืนยันปิดกะ', verb: 'ปิด' },
}

/** นับเงิน → ดูส่วนต่าง → ยืนยัน 2 ชั้น ใช้ทั้งเปิดและปิดกะ (architecture 5.12) */
export function ShiftCountModal({ mode, expected, onConfirm, onClose }: { mode: 'open' | 'close'; expected: number; onConfirm: (counted: number, note: string) => void; onClose: () => void }) {
  const t = text[mode]
  const tone = mode === 'open' ? 'bg-leaf-600 text-white hover:bg-leaf-600/90' : 'bg-danger text-white hover:bg-danger/90'
  const [counted, setCounted] = useState('')
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState(false)
  const diff = toSatang(counted) - expected

  return (
    <Modal title={t.title} onClose={onClose}>
      <div className="space-y-4 px-5 py-4">
        <p className="text-sm text-ink/70">{t.hint}</p>
        <dl className="grid grid-cols-2 gap-3 rounded-xl bg-wood-50 p-4 text-sm">
          <dt className="flex items-center gap-2 text-ink/60"><Wallet className="size-4" aria-hidden /> {t.expected}</dt>
          <dd className="text-right font-medium">฿{baht(expected)}</dd>
          <dt className="flex items-center gap-2 text-ink/60">
            {counted !== '' && (diff === 0 ? <CircleCheck className="size-4 text-leaf-600" aria-hidden /> : <TriangleAlert className="size-4 text-danger" aria-hidden />)} ส่วนต่าง
          </dt>
          <dd className={`text-right font-semibold ${counted === '' ? 'text-ink/40' : diff === 0 ? 'text-leaf-600' : 'text-danger'}`}>
            {counted === '' ? '—' : diff === 0 ? 'ตรงกัน' : `${diff > 0 ? '+' : ''}${baht(diff)}`}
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
            <span className="mr-auto self-center text-sm">{t.verb}กะด้วยเงิน ฿{baht(toSatang(counted))} ใช่ไหม</span>
            <Button variant="outline" onClick={() => setConfirming(false)}>แก้ไข</Button>
            <Button className={tone} onClick={() => onConfirm(toSatang(counted), note.trim())}><Check /> {t.confirm}</Button>
          </>
        ) : (
          <Button className={tone} disabled={counted === ''} onClick={() => setConfirming(true)}>{mode === 'open' ? <LockOpen /> : <Lock />} {t.ok}</Button>
        )}
      </footer>
    </Modal>
  )
}
