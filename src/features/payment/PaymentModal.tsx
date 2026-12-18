import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Modal } from '../../components/Modal'
import { baht, todayISO } from '../../lib/format'
import { useStore } from '../../mock/store'
import type { Order } from '../../types'
import { BillAdjust, BillTotals, PayRows } from './BillParts'
import { useBill } from './useBill'

/** ขายสินค้า (sale) แพ็กเกจ (packageSale) หรือวอเชอร์ (voucherSale) — ออเดอร์สร้างตอนกดยืนยันรับเงินเท่านั้น ปิดหน้าต่างก่อนจ่ายแล้วไม่เกิดอะไร (ออเดอร์บริการจ่ายที่หน้า /payment/:id) */
export function PaymentModal({ sale, packageSale, voucherSale, onSold, onClose }: { sale?: { productId: string; qty: number }[]; packageSale?: { planId: string; customerId: string }; voucherSale?: { campaignId: string }; onSold?: (codes: string[]) => void; onClose: () => void }) {
  const { products, packagePlans, customers, voucherCampaigns, sellProducts, sellPackage, sellVoucher } = useStore()
  const blank: Order = { id: '', orderNo: '', date: todayISO(), channelId: 'walkin', status: 'completed', guests: [], payments: [], tip: 0 }
  const plan = packageSale && packagePlans.find((p) => p.id === packageSale.planId)!
  const campaign = voucherSale && voucherCampaigns.find((c) => c.id === voucherSale.campaignId)!
  const order: Order = sale
    ? { ...blank, orderNo: 'ขายสินค้า', products: sale.map((l) => { const p = products.find((x) => x.id === l.productId)!; return { id: l.productId, productId: l.productId, name: p.name, qty: l.qty, price: p.price } }) }
    : plan
      ? { ...blank, orderNo: 'ขายแพ็กเกจ', packageSale: { packageId: '', customerId: packageSale.customerId, customerName: customers.find((c) => c.id === packageSale.customerId)!.nickname, name: plan.name, price: plan.price } }
      : { ...blank, orderNo: 'ขายวอเชอร์', voucherSale: { campaignId: campaign!.id, name: campaign!.name, price: campaign!.price, codes: [] } }
  const bill = useBill(order)

  const confirm = () => {
    const payments = bill.payments()
    let err: string | null = null
    if (voucherSale) {
      const res = sellVoucher(voucherSale.campaignId, payments)
      if ('error' in res) err = res.error
      else onSold?.(res.codes)
    } else if (sale) err = sellProducts(sale, payments, bill.use())
    else err = sellPackage(packageSale!.planId, packageSale!.customerId, payments)
    if (err) return void toast.error(err)
    toast.success('บันทึกการขายแล้ว')
    onClose()
  }

  return (
    <Modal title={`ชำระเงิน — ${order.orderNo}`} onClose={onClose} wide>
      <div className="grid gap-6 px-5 py-4 md:grid-cols-[1fr_1.2fr]">
        <section className="space-y-3">
          <h3 className="text-sm font-medium text-ink/60">รายการ</h3>
          <ul className="space-y-1.5 text-sm">
            {order.packageSale && (
              <li className="flex justify-between">
                <span>แพ็กเกจ {order.packageSale.name} — {order.packageSale.customerName}</span>
                <span>฿{baht(order.packageSale.price)}</span>
              </li>
            )}
            {order.voucherSale && (
              <li className="flex justify-between">
                <span>วอเชอร์ {order.voucherSale.name} ({campaign!.codesPerSale} โค้ด)</span>
                <span>฿{baht(order.voucherSale.price)}</span>
              </li>
            )}
            {order.products?.map((l) => (
              <li key={l.id} className="flex justify-between">
                <span>{l.name} ×{l.qty}</span>
                <span>฿{baht(l.qty * l.price)}</span>
              </li>
            ))}
          </ul>
          <BillAdjust bill={bill} />
          <div className="border-t border-wood-100 pt-3">
            <BillTotals bill={bill} />
            <div className="flex justify-between pt-1 text-lg font-semibold"><span>ต้องชำระ</span><span>฿{baht(bill.due)}</span></div>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-medium text-ink/60">ช่องทางชำระ</h3>
          <PayRows bill={bill} />
        </section>
      </div>

      <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
        <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
        <Button disabled={bill.kind !== 'full'} onClick={confirm}>
          {bill.due === 0 && bill.covered > 0 ? 'ยืนยันตัดยอด' : `ยืนยันรับเงิน ฿${baht(bill.due)}`}
        </Button>
      </footer>
    </Modal>
  )
}
