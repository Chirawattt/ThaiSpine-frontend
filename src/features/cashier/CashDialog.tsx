import { Check, Coins, FileText, Tag, Wallet } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Modal } from '../../components/Modal'
import { drawerCash } from '../../lib/cashier'
import { baht, toSatang } from '../../lib/format'
import { useStore } from '../../mock/store'

const NEW = '__new'
const text = {
  in: { title: 'นำเงินเข้า', amount: 'เงินที่นำเข้าลิ้นชัก (บาท)', done: 'นำเงินเข้า' },
  out: { title: 'นำเงินออก', amount: 'เงินที่นำออกจากลิ้นชัก (บาท)', done: 'นำเงินออก' },
}

export function CashDialog({ kind, onClose }: { kind: 'in' | 'out'; onClose: () => void }) {
  const { shift, cashCategories, addCash } = useStore()
  const t = text[kind]
  const categories = cashCategories[kind]
  const [cat, setCat] = useState(categories[0])
  const [newCat, setNewCat] = useState('')
  const newCatRef = useRef<HTMLInputElement>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<{ cat?: string; amount?: string }>({})
  if (!shift) return null
  const inDrawer = drawerCash(shift)

  const save = async () => {
    const category = cat === NEW ? newCat.trim() : cat
    const satang = toSatang(amount)
    const e: typeof errors = {}
    if (!category) e.cat = 'ระบุชื่อหมวดหมู่'
    if (satang <= 0) e.amount = 'กรอกจำนวนเงินที่มากกว่า 0'
    else if (kind === 'out' && satang > inDrawer) e.amount = `เงินในลิ้นชักมีแค่ ฿${baht(inDrawer)}`
    setErrors(e)
    if (Object.keys(e).length) return
    const err = await addCash(kind, { category, amount: satang, note: note.trim() })
    if (err) return void toast.error(err)
    toast.success(`${t.done} ฿${baht(satang)} แล้ว`)
    onClose()
  }

  return (
    <Modal title={t.title} onClose={onClose}>
      <form
        onSubmit={(ev) => {
          ev.preventDefault()
          save()
        }}
      >
        <div className="space-y-4 px-5 py-4">
          <dl className="flex items-baseline justify-between rounded-xl bg-wood-50 px-4 py-3">
            <dt className="flex items-center gap-2 text-sm text-ink/60"><Wallet className="size-4" aria-hidden /> เงินในลิ้นชักตอนนี้</dt>
            <dd className="text-lg font-semibold">฿{baht(inDrawer)}</dd>
          </dl>
          <Field data-invalid={!!errors.cat}>
            <FieldLabel htmlFor="cash-cat"><Tag className="size-4 text-ink/50" aria-hidden /> หมวดหมู่</FieldLabel>
            <Select
              value={cat}
              onValueChange={(v) => {
                setCat(v)
                // Select คืนโฟกัสให้ปุ่มตอนปิด จึงรอแล้วค่อยย้ายโฟกัสมาที่ช่องชื่อหมวดใหม่
                if (v === NEW) setTimeout(() => newCatRef.current?.focus(), 50)
              }}
            >
              <SelectTrigger id="cash-cat" className="w-full" aria-invalid={!!errors.cat}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                <SelectItem value={NEW}>+ เพิ่มหมวดหมู่ใหม่</SelectItem>
              </SelectContent>
            </Select>
            {cat === NEW && <Input ref={newCatRef} aria-label="ชื่อหมวดหมู่ใหม่" placeholder="ชื่อหมวดหมู่ เช่น ค่าน้ำ" maxLength={30} value={newCat} aria-invalid={!!errors.cat} onChange={(e) => setNewCat(e.target.value)} />}
            {errors.cat && <FieldError>{errors.cat}</FieldError>}
          </Field>
          <Field data-invalid={!!errors.amount}>
            <FieldLabel htmlFor="cash-amount"><Coins className="size-4 text-ink/50" aria-hidden /> {t.amount}</FieldLabel>
            <Input id="cash-amount" className="h-11 text-right text-lg md:text-lg" inputMode="decimal" placeholder="0" autoFocus={cat !== NEW} value={amount} aria-invalid={!!errors.amount} onChange={(e) => setAmount(e.target.value)} />
            {errors.amount && <FieldError>{errors.amount}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="cash-note"><FileText className="size-4 text-ink/50" aria-hidden /> รายละเอียด</FieldLabel>
            <Textarea id="cash-note" rows={3} maxLength={100} placeholder="เช่น ซื้อน้ำมันนวด" value={note} onChange={(e) => setNote(e.target.value)} />
            <p className="text-right text-xs text-ink/50">{note.length}/100</p>
          </Field>
        </div>
        <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
          <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button type="submit"><Check /> บันทึก</Button>
        </footer>
      </form>
    </Modal>
  )
}
