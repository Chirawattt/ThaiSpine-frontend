import { Banknote, CreditCard, Landmark, Plus, Trash2, Wallet as WalletIcon, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cardWalletEnabled, salesEnabled } from '../../lib/features'
import { baht } from '../../lib/format'
import { methodLabel } from '../../lib/labels'
import { hoursText, isVoucher, targets, type Wallet } from '../../lib/package'
import { useStore } from '../../mock/store'
import type { PayMethod } from '../../types'
import type { Bill } from './useBill'

const methods: PayMethod[] = cardWalletEnabled ? ['cash', 'card', 'transfer', 'ewallet'] : ['cash', 'transfer']
const methodIcon = { cash: Banknote, card: CreditCard, transfer: Landmark, ewallet: WalletIcon }
const subLabel = { card: 'ประเภทบัตร', transfer: 'บัญชีที่รับโอน', ewallet: 'E-Wallet' } as const
const leftText = (p: Wallet) => (p.kind === 'cash' ? `฿${baht(p.left)}` : p.kind === 'hours' ? hoursText(p.left) : `${p.left} ครั้ง`)

/** ส่วนลด ตัดแพ็กเกจ/วอเชอร์ โค้ด และทิป */
export function BillAdjust({ bill }: { bill: Bill }) {
  const { services } = useStore()
  const { order, used } = bill
  return (
    <div className="space-y-4 text-sm">
      {bill.discounts.length > 0 && (
        <div className="space-y-1.5">
          <p className="font-medium">ส่วนลด</p>
          <ToggleGroup type="single" variant="chip" className="w-full flex-wrap" aria-label="ส่วนลด" value={bill.discountId} onValueChange={bill.pickDiscount}>
            {bill.discounts.map((d) => <ToggleGroupItem key={d.id} value={d.id}>{d.label}</ToggleGroupItem>)}
          </ToggleGroup>
        </div>
      )}
      {bill.balances.length > 0 && (
        <div className="space-y-2">
          <p className="font-medium">ใช้แพ็กเกจ / วอเชอร์ — แตะรายการที่จะตัด</p>
          {bill.balances.map((p) => {
            const label = isVoucher(p) ? p.code : p.name
            return (
              <div key={p.id}>
                <p className="mb-1">{label} <span className="text-ink/60">· เหลือ {leftText(p)}</span></p>
                <ToggleGroup type="multiple" variant="chip" className="w-full flex-wrap" aria-label={`ตัด ${label}`} value={used.filter((r) => (r.packageId ?? r.voucherId) === p.id).map((r) => r.itemId)} onValueChange={(ids) => bill.pickItems(p.id, ids)}>
                  {targets(p, order).filter((t) => !order.redemptions?.some((r) => r.itemId === t.id)).map((t) => {
                    const on = used.some((r) => (r.packageId ?? r.voucherId) === p.id && r.itemId === t.id)
                    return <ToggleGroupItem key={t.id} value={t.id} disabled={!on && !bill.canPick(p.id, t.id)}>{t.item ? `${t.guest}: ${services.find((s) => s.id === t.item!.serviceId)!.name} ${t.item.duration} นาที` : `${t.product!.name} ×${t.product!.qty}`}</ToggleGroupItem>
                  })}
                </ToggleGroup>
              </div>
            )
          })}
        </div>
      )}
      {salesEnabled && (
        <div className="space-y-1">
          <label htmlFor="pay-code" className="font-medium">โค้ดวอเชอร์</label>
          <div className="flex max-w-sm gap-2">
            <Input id="pay-code" className="uppercase" autoComplete="off" value={bill.code} onChange={(e) => bill.changeCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && bill.addCode()} aria-invalid={!!bill.codeError} />
            <Button type="button" variant="outline" disabled={!bill.code.trim()} onClick={bill.addCode}>ใช้โค้ด</Button>
          </div>
          {bill.codeError && <p role="alert" className="text-danger">{bill.codeError}</p>}
          {bill.entered.map((v) => (
            <div key={v.id} className="flex max-w-sm items-center justify-between gap-2">
              <span>{v.code} · {v.name}</span>
              <Button type="button" variant="ghost" size="icon" className="text-ink/50 hover:text-danger" aria-label={`เอาโค้ด ${v.code} ออก`} onClick={() => bill.removeCode(v.id)}><X /></Button>
            </div>
          ))}
        </div>
      )}
      {order.guests.length > 0 && (
        <div className="space-y-1">
          <label htmlFor="pay-tip" className="block font-medium">ทิปหมอ (บาท)</label>
          <Input id="pay-tip" className="w-32" inputMode="decimal" placeholder="0" value={bill.tip} onChange={(e) => bill.changeTip(e.target.value)} />
          {bill.tipAmount > 0 && <p className="text-ink/60">ทิปจะจ่ายให้หมอจากลิ้นชักทันที</p>}
        </div>
      )}
    </div>
  )
}

/** สรุปยอด: ราคารวม หักส่วนลด/แพ็กเกจ/ที่จ่ายแล้ว บวกทิป (ไม่รวมบรรทัด "ต้องชำระ") */
export function BillTotals({ bill }: { bill: Bill }) {
  const { order } = bill
  const line = (key: string, label: string, value: string, className = '') => (
    <div key={key} className={`flex justify-between gap-3 ${className}`}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>
  )
  return (
    <dl className="space-y-1 text-sm">
      {line('gross', 'ราคารวม', `฿${baht(bill.gross)}`)}
      {order.discount && line('discount', `${order.discount.packageId ? 'แพ็กเกจ' : order.discount.voucherId ? 'วอเชอร์' : 'โปรโมชั่น'} ${order.discount.name}`, `−฿${baht(order.discount.amount)}`, 'text-leaf-600')}
      {bill.discount > 0 && line('chosen', 'ส่วนลด', `−฿${baht(bill.discount)}`, 'text-leaf-600')}
      {[...(order.redemptions ?? []), ...bill.used].map((r) => line(r.id, `ตัด${r.voucherId ? 'วอเชอร์' : 'แพ็กเกจ'} ${r.name}`, `−฿${baht(r.amount)}`, 'text-leaf-600'))}
      {bill.moneyPaid > 0 && line('paid', 'ชำระไปแล้ว', `−฿${baht(bill.moneyPaid)}`, 'text-ink/60')}
      {bill.tipAmount > 0 && line('tip', 'ทิป', `+฿${baht(bill.tipAmount)}`)}
    </dl>
  )
}

/** ช่องทางชำระ แบ่งจ่ายได้หลายแถว และเงินทอน — tiles = ปุ่มช่องทางใหญ่มีไอคอน (หน้าชำระเงิน) */
export function PayRows({ bill }: { bill: Bill }) {
  const { settings } = useStore()
  const { rows, sum, due, cash, change, received, subsOf } = bill
  // แบ่งจ่ายหลายแถว → ปุ่มใหญ่ซ้ำกันจะดันยอดตกจอ จึงย่อเป็นชิป
  const big = rows.length === 1
  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={i} className="rounded-xl border border-wood-200 bg-white p-3">
          <div className="flex items-start gap-1.5">
            <ToggleGroup type="single" variant={big ? 'outline' : 'chip'} spacing={big ? 2 : 1.5} className={big ? 'grid w-full grid-cols-2' : 'flex-wrap'} aria-label="ช่องทาง" value={r.method} onValueChange={(v) => v && bill.setRow(i, { method: v as PayMethod, channelId: undefined })}>
              {methods.map((m) => {
                const Icon = methodIcon[m]
                return (
                  <ToggleGroupItem key={m} value={m} className={big ? 'h-20 flex-col gap-1.5 border-wood-200 text-base data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground' : ''}>
                    {big && <Icon className="size-6" aria-hidden />}
                    {methodLabel[m]}
                  </ToggleGroupItem>
                )
              })}
            </ToggleGroup>
            {rows.length > 1 && (
              <Button variant="ghost" size="icon" className="ml-auto text-ink/50 hover:text-danger" aria-label="ลบช่องทางนี้" onClick={() => bill.removeRow(i)}>
                <Trash2 />
              </Button>
            )}
          </div>
          {r.method !== 'cash' && subsOf(r.method).length > 0 && (
            <Field className="mt-2">
              <FieldLabel htmlFor={`pay-sub-${i}`}>{subLabel[r.method]}{r.method === 'card' && settings.requireCardType && <span className="text-danger"> *</span>}</FieldLabel>
              <Select value={r.channelId ?? 'none'} onValueChange={(v) => bill.setRow(i, { channelId: v === 'none' ? undefined : v })}>
                <SelectTrigger id={`pay-sub-${i}`} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">ไม่ระบุ</SelectItem>
                  {subsOf(r.method).map((c) => <SelectItem key={c.id} value={c.id}>{c.method === 'transfer' ? `${c.bank} ${c.accountNo}` : c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          )}
          <Field className="mt-2">
            <FieldLabel htmlFor={`pay-amount-${i}`}>จำนวนเงิน (บาท)</FieldLabel>
            <Input id={`pay-amount-${i}`} className="h-11 text-lg md:text-lg" inputMode="decimal" value={r.amount} onChange={(e) => bill.setRow(i, { amount: e.target.value })} />
          </Field>
        </div>
      ))}

      {bill.cardMissing && <p role="alert" className="text-sm text-danger">เลือกประเภทบัตรก่อนยืนยันรับเงิน</p>}
      {sum !== due && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-danger">{sum < due ? `ยังขาด ฿${baht(due - sum)}` : `เกิน ฿${baht(sum - due)}`}</span>
          {sum < due && (
            <Button variant="outline" onClick={bill.addRow}>
              <Plus /> แบ่งจ่ายอีกช่องทาง
            </Button>
          )}
        </div>
      )}

      {cash > 0 && (
        <div className="rounded-xl border border-wood-200 bg-white p-3">
          <Field>
            <FieldLabel htmlFor="pay-received">รับเงินสดมา</FieldLabel>
            <Input id="pay-received" className="h-11 text-lg md:text-lg" inputMode="decimal" value={received} onChange={(e) => bill.setReceived(e.target.value)} />
          </Field>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[cash, 50000, 100000].map((v, i) => (
              <Button key={i} variant="outline" className="rounded-full font-normal" onClick={() => bill.setReceived(String(v / 100))}>
                {i === 0 ? 'พอดี' : `฿${baht(v)}`}
              </Button>
            ))}
          </div>
          {received !== '' && (
            <p className={`mt-2 text-lg font-semibold ${change >= 0 ? 'text-leaf-600' : 'text-danger'}`}>
              {change >= 0 ? `เงินทอน ฿${baht(change)}` : `ขาดอีก ฿${baht(-change)}`}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
