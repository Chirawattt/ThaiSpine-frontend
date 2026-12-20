import { CreditCard, Hash, ImageUp, ListChecks, PenLine, ReceiptText, StickyNote, Store, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { todayISO } from '@/lib/format'
import { buildReceipt, receiptErrors } from '@/lib/receipt'
import { useStore } from '@/mock/store'
import type { Customer, CustomerPackage, Order, Service, ReceiptSettings } from '@/types'
import { Choice, Section, SettingsShell, Tabs } from '../SettingsShell'
import { useDraft } from '../useDraft'
import { Receipt } from './Receipt'

const MAX_LOGO = 300 * 1024

function Item({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
    </div>
  )
}

/** สวิตช์ 1 รายการ: ชื่ออยู่ซ้าย สวิตช์ + สถานะอยู่ขวา — label ต้อง relative: Radix วาง input ซ่อนแบบ absolute ไว้ข้างสวิตช์ ถ้าไม่มี ancestor ที่ relative มันจะหลุดกรอบเลื่อนจนทั้งหน้าเลื่อนได้ */
function Toggle({ label, icon: Icon, value, onChange }: { label: string; icon: React.ComponentType<{ className?: string }>; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="relative flex min-h-11 items-center justify-between gap-3 rounded-lg border border-wood-100 px-3.5 py-2">
      <span className="flex items-center gap-2.5 text-sm font-medium"><Icon className="size-4 text-wood-800" />{label}</span>
      <span className="flex items-center gap-2.5">
        <span className="text-sm text-ink/70">{value ? 'แสดง' : 'ไม่แสดง'}</span>
        <Switch checked={value} onCheckedChange={onChange} aria-label={label} />
      </span>
    </label>
  )
}

/** ตั้งค่า > ใบเสร็จ/ใบกำกับภาษี: ฟอร์มซ้าย ตัวอย่างสดขวา */
export function ReceiptPage() {
  const { receipt, saveReceipt, shop, services } = useStore()
  const d = useDraft(receipt, saveReceipt)
  const r = d.draft
  const set = (patch: Partial<ReceiptSettings>) => d.setDraft((x) => ({ ...x, ...patch }))
  const errors = receiptErrors(r)
  const [logoError, setLogoError] = useState('')
  const file = useRef<HTMLInputElement>(null)

  // ตัวอย่างสร้างจากโค้ดเดียวกับใบเสร็จจริง ใช้ออเดอร์สมมติ 2 ลูกค้า + ส่วนลด + แพ็กเกจคงเหลือ
  const model = useMemo(() => {
    const today = todayISO()
    // ร้านยังไม่มีบริการ = ใช้บริการสมมติ ตัวอย่างใบเสร็จยังต้องแสดงได้
    const list: Service[] = services.some((x) => x.active) ? services : [{ id: 'sample', groupId: '', name: 'นวดตัวอย่าง', short: 'นวด', nameEn: 'Sample massage', bedKinds: ['bed'], active: true, variants: [{ duration: 60, price: 40000, cost: 0, commission: 0 }] }]
    const sv = list.filter((x) => x.active)
    const item = (n: number) => { const s = sv[n % sv.length]; const v = s.variants[0]; return { id: `i${n}`, serviceId: s.id, duration: v.duration, price: v.price, start: 600, staffId: null, bedId: null, isRequest: false } }
    const people: Customer[] = [
      { id: 'c1', memberCode: '', nickname: 'คุณตัวอย่าง', firstName: 'สมหญิง', lastName: 'ตัวอย่าง', gender: 'female', notes: [], createdAt: today },
      { id: 'c2', memberCode: '', nickname: 'Guest', notes: [], createdAt: today },
    ]
    const pkg: CustomerPackage = { id: 'p1', customerId: 'c1', name: 'นวดไทย 10 ฟรี 1', kind: 'times', total: 11, left: 5, boughtAt: today, expiresAt: '2999-12-31' }
    const a = item(0), b = item(1)
    const gross = a.price + b.price
    const discount = Math.round(gross / 10)
    const order: Order = {
      id: 'sample', orderNo: 'R0123456789', date: today, channelId: 'walkin', status: 'completed', tip: 0, note: 'ตัวอย่างหมายเหตุ',
      guests: [{ id: 'g1', name: 'คุณตัวอย่าง', customerId: 'c1', items: [a] }, { id: 'g2', name: 'Guest', items: [b] }],
      discount: { name: '10%', amount: discount },
      payments: [{ id: 'y1', method: 'cash', amount: gross - discount - 5000, at: 11 * 60 }, { id: 'y2', method: 'transfer', amount: 5000, at: 11 * 60 }],
    }
    return buildReceipt(order, { services: list, customers: people, packages: [pkg], vouchers: [], settings: r })
  }, [services, r])

  const pickLogo = (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return setLogoError('เลือกไฟล์รูปภาพเท่านั้น')
    if (f.size > MAX_LOGO) return setLogoError('รูปใหญ่เกิน 300 KB')
    setLogoError('')
    const rd = new FileReader()
    rd.onload = () => set({ logo: String(rd.result) })
    rd.readAsDataURL(f)
  }
  const text = (k: 'nameTh' | 'addressTh' | 'nameEn' | 'addressEn' | 'phone' | 'taxId') => ({ value: r[k], onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }) })
  const yesNo = [{ value: 'summary', label: 'แสดงสรุปรวมตามประเภท' }, { value: 'split', label: 'แสดงแยกรายการ' }] as const

  return (
    <SettingsShell title="ใบเสร็จ/ใบกำกับภาษี" dirty={d.dirty} canSave={Object.keys(errors).length === 0} onSave={d.save} onReset={d.reset}>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="rounded-xl border border-wood-100 bg-white p-5">
          <Section title="ข้อมูลหัวใบเสร็จ" icon={Store} hint="แสดงบนหัวใบเสร็จ ภาษาไหนว่างจะใช้ชื่อ/ที่อยู่ภาษาไทยแทน">
            <div className="grid gap-x-5 gap-y-4 pt-1 md:grid-cols-2">
              <Item label="ชื่อ (ภาษาไทย)">
                <Field data-invalid={!!errors.nameTh}><Input aria-label="ชื่อ (ภาษาไทย)" {...text('nameTh')} aria-invalid={!!errors.nameTh} />{errors.nameTh && <FieldError>{errors.nameTh}</FieldError>}</Field>
              </Item>
              <Item label="ชื่อ (ภาษาอังกฤษ)"><Input aria-label="ชื่อ (ภาษาอังกฤษ)" {...text('nameEn')} /></Item>
              <Item label="ที่อยู่ (ภาษาไทย)"><Textarea rows={2} aria-label="ที่อยู่ (ภาษาไทย)" {...text('addressTh')} /></Item>
              <Item label="ที่อยู่ (ภาษาอังกฤษ)"><Textarea rows={2} aria-label="ที่อยู่ (ภาษาอังกฤษ)" {...text('addressEn')} /></Item>
              <Item label="เบอร์โทรศัพท์">
                <Field data-invalid={!!errors.phone}><Input aria-label="เบอร์โทรศัพท์" inputMode="tel" {...text('phone')} aria-invalid={!!errors.phone} />{errors.phone && <FieldError>{errors.phone}</FieldError>}</Field>
              </Item>
              <Item label="เลขประจำตัวผู้เสียภาษี">
                <Field data-invalid={!!errors.taxId}><Input aria-label="เลขประจำตัวผู้เสียภาษี" inputMode="numeric" maxLength={13} {...text('taxId')} aria-invalid={!!errors.taxId} />{errors.taxId && <FieldError>{errors.taxId}</FieldError>}</Field>
              </Item>
              <Item label="โลโก้" className="md:col-span-2">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="grid h-20 w-40 shrink-0 place-items-center rounded-lg border border-dashed border-wood-200 bg-wood-50 text-xs text-ink/60">
                    {r.logo ? <img src={r.logo} alt="โลโก้ร้าน" className="max-h-full max-w-full object-contain p-1" /> : 'ยังไม่มีโลโก้'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pickLogo(e.target.files?.[0]); e.target.value = '' }} />
                    <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()}><ImageUp /> อัปโหลดรูป</Button>
                    <Button type="button" variant="outline" size="sm" disabled={!r.logo} onClick={() => { set({ logo: '' }); setLogoError('') }}><Trash2 /> ลบรูป</Button>
                  </div>
                  <p className="basis-full text-xs text-ink/60">ไฟล์รูปไม่เกิน 300 KB</p>
                  {logoError && <p role="alert" className="basis-full text-sm text-danger">{logoError}</p>}
                </div>
              </Item>
            </div>
          </Section>

          <Section title="รูปแบบใบเสร็จ" icon={ReceiptText}>
            <div className="grid gap-x-5 gap-y-4 pt-1 md:grid-cols-2">
              <Item label="ประเภทใบเสร็จ"><Choice label="ประเภทใบเสร็จ" value={r.kind} onChange={(kind) => set({ kind })} options={[{ value: 'receipt', label: 'ใบเสร็จรับเงิน' }, { value: 'taxInvoice', label: 'ใบกำกับภาษีแบบย่อ' }]} /></Item>
              <Item label="ภาษาเริ่มต้น"><Choice label="ภาษาเริ่มต้น" value={r.lang} onChange={(lang) => set({ lang })} options={[{ value: 'th', label: 'ภาษาไทย' }, { value: 'en', label: 'ภาษาอังกฤษ' }]} /></Item>
              <Item label="รายการบริการ"><Choice label="รายการบริการ" value={r.group} onChange={(group) => set({ group })} options={[{ value: 'item', label: 'ตามรายการ' }, { value: 'customer', label: 'ตามลูกค้า' }]} /></Item>
              <Item label="แสดงชื่อลูกค้า"><Choice label="แสดงชื่อลูกค้า" value={r.nameMode} onChange={(nameMode) => set({ nameMode })} options={[{ value: 'nickname', label: 'แสดงชื่อเล่น' }, { value: 'real', label: 'แสดงเฉพาะชื่อจริง' }]} /></Item>
              <Item label="ข้อมูลลูกค้ารายคน" className="md:col-span-2"><Choice label="ข้อมูลลูกค้ารายคน" value={r.customerInfo} onChange={(customerInfo) => set({ customerInfo })} options={[{ value: 'none', label: 'ไม่แสดง' }, { value: 'name', label: 'แสดงชื่อ' }, { value: 'gender', label: 'แสดงชื่อและเพศ' }]} /></Item>
              <Item label="แพ็กเกจคงเหลือ"><Choice label="แพ็กเกจคงเหลือ" value={r.packageMode} onChange={(packageMode) => set({ packageMode })} options={[...yesNo]} /></Item>
              <Item label="เวาเชอร์คงเหลือ"><Choice label="เวาเชอร์คงเหลือ" value={r.voucherMode} onChange={(voucherMode) => set({ voucherMode })} options={[...yesNo]} /></Item>
            </div>
          </Section>

          <Section title="รายการที่แสดงบนใบเสร็จ" icon={ListChecks}>
            <div className="grid gap-3 pt-1 md:grid-cols-2">
              <Toggle icon={CreditCard} label="แสดงช่องทางชำระเงิน" value={r.showPayments} onChange={(showPayments) => set({ showPayments })} />
              <Toggle icon={Hash} label="แสดง POS ID" value={r.showPosId} onChange={(showPosId) => set({ showPosId })} />
              <Toggle icon={StickyNote} label="แสดงหมายเหตุ" value={r.showNote} onChange={(showNote) => set({ showNote })} />
              <Toggle icon={PenLine} label="แสดงลายเซ็นบนใบเสร็จ" value={r.showSignature} onChange={(showSignature) => set({ showSignature })} />
            </div>
          </Section>
        </div>

        <aside className="rounded-xl border border-wood-100 bg-wood-50 p-4 xl:sticky xl:top-0" aria-label="ตัวอย่างใบเสร็จ">
          <Tabs className="mb-3 w-full" value={r.group} onChange={(group) => set({ group })} tabs={[{ value: 'item', label: 'ตามรายการ' }, { value: 'customer', label: 'ตามลูกค้า' }]} />
          <h2 className="mb-2 text-center font-semibold">ตัวอย่างใบเสร็จ</h2>
          <div className="mx-auto max-w-[20rem] rounded bg-white p-2 shadow-[0_2px_6px_rgba(60,40,20,0.14)]"><Receipt m={model} s={r} posId={shop.info.code} /></div>
          <p className="mt-2 text-center text-xs text-ink/60">ข้อมูลในตัวอย่างเป็นข้อมูลสมมติ</p>
        </aside>
      </div>
    </SettingsShell>
  )
}
