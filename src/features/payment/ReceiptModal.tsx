import { Copy, Printer } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { buildReceipt } from '@/lib/receipt'
import { useStore } from '@/mock/store'
import type { Order } from '@/types'
import { ReceiptPrint } from '../board/ReceiptPrint'
import { Receipt } from '../settings/receipt/Receipt'
import { Choice } from '../settings/SettingsShell'

/** ใบเสร็จก่อนพิมพ์: เด้งหลังรับเงินครบ และจากปุ่มในออเดอร์ · ภาษา/การจัดรายการมีผลเฉพาะครั้งนี้ */
export function ReceiptModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const { receipt, shop, services, customers, customerPackages, vouchers } = useStore()
  const [lang, setLang] = useState(receipt.lang)
  const [group, setGroup] = useState(receipt.group)
  const [printing, setPrinting] = useState(false)
  const settings = { ...receipt, lang, group }
  const m = buildReceipt(order, { services, customers, packages: customerPackages, vouchers, settings })
  const copy = () => navigator.clipboard.writeText(m.codes.join('\n')).then(() => toast.success('คัดลอกแล้ว'), () => toast.error('คัดลอกไม่ได้ ให้จดโค้ดแทน'))

  return (
    <Modal title={receipt.kind === 'taxInvoice' ? 'ใบกำกับภาษีอย่างย่อ' : 'ใบเสร็จรับเงิน'} onClose={onClose} wide keep>
      <div className="grid gap-4 px-5 py-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-sm font-medium">ภาษา</p>
            <Choice label="ภาษา" value={lang} onChange={setLang} options={[{ value: 'th', label: 'ภาษาไทย' }, { value: 'en', label: 'ภาษาอังกฤษ' }]} />
          </div>
          {order.guests.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">รายการบริการ</p>
              <Choice label="รายการบริการ" value={group} onChange={setGroup} options={[{ value: 'item', label: 'ตามรายการ' }, { value: 'customer', label: 'ตามลูกค้า' }]} />
            </div>
          )}
          {m.codes.length > 0 && (
            <section aria-label="โค้ดวอเชอร์" className="space-y-2 rounded-xl bg-honey-100 p-3 text-center">
              <h3 className="text-sm font-medium">โค้ดวอเชอร์</h3>
              <ul className="text-lg font-semibold tracking-wider break-all select-all">
                {m.codes.map((c) => <li key={c}>{c}</li>)}
              </ul>
              <Button variant="outline" onClick={copy}><Copy /> คัดลอก</Button>
            </section>
          )}
        </div>
        <div className="min-w-0 rounded-xl bg-wood-50 p-3" role="region" aria-label="ตัวอย่างใบเสร็จ">
          <div className="mx-auto max-w-[20rem] rounded bg-white p-2 shadow-[0_2px_6px_rgba(60,40,20,0.14)]"><Receipt m={m} s={settings} posId={shop.info.code} /></div>
        </div>
      </div>
      <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-wood-100 bg-white px-5 py-3.5">
        <Button variant="outline" size="lg" onClick={onClose}>เสร็จสิ้น</Button>
        <Button size="lg" onClick={() => setPrinting(true)}><Printer /> พิมพ์ใบเสร็จ</Button>
      </footer>
      {printing && <ReceiptPrint order={order} settings={settings} onDone={() => setPrinting(false)} />}
    </Modal>
  )
}
