import { ArrowLeft, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { addDays, baht, thaiDate, todayISO } from '@/lib/format'
import { kindLabel, valueText } from '@/lib/package'
import { useStore } from '@/mock/store'
import type { Customer, Order, PackageKind, PackagePlan, Scope, VoucherCampaign } from '@/types'
import { SearchBox } from '../booking/Pickers'
import { card, Checkout } from '../payment/Checkout'
import { ReceiptModal } from '../payment/ReceiptModal'
import { useBill } from '../payment/useBill'
import { BuyerFields } from './BuyerFields'
import { LeaveDialog } from './LeaveDialog'
import { PickShell } from './PickShell'
import { useBuyer } from './useBuyer'
import { useSaleSteps } from './useSaleSteps'

type Type = 'package' | 'voucher'
const typeLabel: Record<Type, string> = { package: 'แพ็กเกจ', voucher: 'วอเชอร์' }
const kinds = Object.keys(kindLabel) as PackageKind[]
const what = (x: PackagePlan | VoucherCampaign) => ('codesPerSale' in x ? `${valueText(x.kind, x.value)} × ${x.codesPerSale} โค้ด` : valueText(x.kind, x.value, x.uses))
const scopeText = (s: Scope, list: { id: string; name: string }[]) => (s.mode === 'all' ? 'ทั้งหมด' : (s.mode === 'some' && list.filter((x) => s.ids.includes(x.id)).map((x) => x.name).join(', ')) || 'ใช้ไม่ได้')

/** /sale/package — ขายแพ็กเกจ/วอเชอร์ บิลละหนึ่งรายการ · แพ็กเกจและโค้ดสร้างตอนยืนยันรับเงินเท่านั้น */
export function PackageSalePage() {
  const { packagePlans, voucherCampaigns, services, products, orders } = useStore()
  const navigate = useNavigate()
  // ?customer=<id> = มาจากหน้าลูกค้า
  const from = useSearchParams()[0].get('customer') ?? undefined
  const buyer = useBuyer(from)
  const [tab, setTab] = useState<Type>('package')
  const [picked, setPicked] = useState<{ type: Type; id: string }>()
  const [q, setQ] = useState('')
  const [note, setNote] = useState('')
  const [soldId, setSoldId] = useState<string>()

  const plans = packagePlans.filter((p) => p.active)
  const campaigns = voucherCampaigns.filter((c) => c.active && c.purpose === 'sale')
  const plan = picked?.type === 'package' ? plans.find((p) => p.id === picked.id) : undefined
  const campaign = picked?.type === 'voucher' ? campaigns.find((c) => c.id === picked.id) : undefined
  const item = plan ?? campaign
  // แพ็กเกจผูกกับลูกค้า วอเชอร์ใครถือโค้ดก็ใช้ได้
  const required = (picked?.type ?? tab) === 'package'
  const ready = !!item && (!required || !!buyer.linked)
  const dirty = !!picked || !!note.trim() || !!buyer.name.trim() || !!buyer.phone.trim()
  const { paying, toPay, blocker, markSaved } = useSaleSteps(ready, dirty)

  const shown = (tab === 'package' ? plans : campaigns).filter((x) => x.name.toLowerCase().includes(q.trim().toLowerCase()))
  const finish = () => navigate(from ? `/customers/${buyer.linked?.id ?? from}` : '/', { replace: true, state: { tab: picked?.type === 'package' ? 'packages' : 'orders' } })
  // ขายเสร็จ → แสดงใบเสร็จ (และโค้ดวอเชอร์) ก่อน ปิดแล้วค่อยออกจากหน้า
  const done = orders.find((o) => o.id === soldId)
  const sold = (orderId: string) => {
    markSaved()
    toast.success('บันทึกการขายแล้ว')
    setSoldId(orderId)
  }
  const overlays = (
    <>
      <LeaveDialog blocker={blocker} />
      {done && <ReceiptModal order={done} onClose={finish} />}
    </>
  )

  if (paying)
    return (
      <>
        <PackagePay plan={plan} campaign={campaign} customer={buyer.linked} name={buyer.name.trim()} phone={buyer.phone.trim() || buyer.linked?.phone} note={note.trim() || undefined} back={() => navigate(-1)} sold={sold} />
        {overlays}
      </>
    )

  return (
    <>
      <PickShell
        title="ขายแพ็กเกจ / วอเชอร์"
        pickerLabel="แพ็กเกจและวอเชอร์"
        total={item?.price ?? 0}
        hint={item && !ready ? 'เลือกลูกค้าก่อนชำระเงิน' : undefined}
        ready={ready}
        onPay={toPay}
        picker={
          <>
            <ToggleGroup type="single" variant="outline" className="w-full" aria-label="ประเภท" value={tab} onValueChange={(v) => v && setTab(v as Type)}>
              {(Object.keys(typeLabel) as Type[]).map((t) => <ToggleGroupItem key={t} value={t} className="h-11 flex-1 border-wood-600 text-base text-wood-900 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground sm:w-28">{typeLabel[t]}</ToggleGroupItem>)}
            </ToggleGroup>
            <div className="flex"><SearchBox value={q} onChange={setQ} label={`ค้นหา${typeLabel[tab]}`} /></div>
            {!shown.length && <p className="py-6 text-center text-sm text-ink/60">{q ? `ไม่พบ${typeLabel[tab]}ที่ค้นหา` : `ยังไม่มี${typeLabel[tab]}ที่เปิดขาย สร้างได้ที่ ตั้งค่า › แพ็กเกจ / วอเชอร์`}</p>}
            {kinds.map((k) => {
              const inKind = shown.filter((x) => x.kind === k)
              if (!inKind.length) return null
              return (
                <section key={k} className="space-y-1.5">
                  <h2 className="text-sm font-medium text-ink/60">{kindLabel[k]}</h2>
                  {inKind.map((x) => {
                    const on = picked?.type === tab && picked.id === x.id
                    return (
                      <button key={x.id} type="button" aria-pressed={on} onClick={() => setPicked({ type: tab, id: x.id })} className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2.5 text-left transition-colors outline-none hover:border-wood-600 focus-visible:ring-3 focus-visible:ring-ring/50 ${on ? 'border-primary ring-1 ring-primary' : 'border-wood-200'}`}>
                        <span className="min-w-0">
                          <span className="block font-medium break-words">{x.name}</span>
                          <span className="block text-xs text-ink/60">{what(x)} · ใช้ได้ {x.validityDays} วัน</span>
                        </span>
                        <span className="shrink-0 font-semibold">฿{baht(x.price)}</span>
                      </button>
                    )
                  })}
                </section>
              )
            })}
          </>
        }
      >
        <BuyerFields buyer={buyer} title={required ? 'ลูกค้า' : 'ผู้ซื้อ'} required={required} note={note} onNote={setNote} />
        <section className={card} aria-label="รายการที่เลือก">
          {!item || !picked ? (
            <p className="py-4 text-center text-sm text-ink/60">ยังไม่ได้เลือก — เลือกแพ็กเกจหรือวอเชอร์จากรายการ</p>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-wood-100 pb-2">
                <p className="min-w-0 flex-1 font-medium break-words">{item.name} <span className="ml-1 rounded-full border border-wood-200 px-2 py-0.5 text-xs font-normal">{typeLabel[picked.type]}</span></p>
                <span className="font-medium tabular-nums">฿{baht(item.price)}</span>
                <Button variant="ghost" size="icon" className="text-ink/50 hover:text-danger" aria-label={`ลบ ${item.name}`} onClick={() => setPicked(undefined)}><Trash2 /></Button>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 pt-2 text-sm">
                <dt className="text-ink/60">ได้รับ</dt><dd>{what(item)}</dd>
                <dt className="text-ink/60">บริการ</dt><dd>{scopeText(item.services, services)}</dd>
                {campaign && campaign.kind !== 'times' && <><dt className="text-ink/60">สินค้า</dt><dd>{scopeText(campaign.products, products)}</dd></>}
                <dt className="text-ink/60">ใช้ได้</dt><dd>{item.validityDays} วัน · หมดอายุ {thaiDate(addDays(todayISO(), item.validityDays))}</dd>
              </dl>
            </>
          )}
        </section>
      </PickShell>
      {overlays}
    </>
  )
}

function PackagePay({ plan, campaign, customer, name, phone, note, back, sold }: { plan?: PackagePlan; campaign?: VoucherCampaign; customer?: Customer; name: string; phone?: string; note?: string; back: () => void; sold: (orderId: string) => void }) {
  const { sellPackage, sellVoucher, withShift } = useStore()
  const item = (plan ?? campaign)!
  const buyerName = name || customer?.nickname
  const blank: Order = { id: '', orderNo: '', date: todayISO(), channelId: 'walkin', status: 'completed', guests: [], payments: [], tip: 0 }
  const order: Order = plan
    ? { ...blank, packageSale: { packageId: '', customerId: customer!.id, customerName: customer!.nickname, name: plan.name, price: plan.price } }
    : { ...blank, voucherSale: { campaignId: campaign!.id, name: campaign!.name, price: campaign!.price, codes: [] } }
  const bill = useBill(order)
  const [payNote, setPayNote] = useState('')
  const [sent, setSent] = useState(false)

  const submit = () =>
    withShift(() => {
      const info = { phone, note, payNote: payNote.trim() || undefined }
      const res = plan
        ? sellPackage(plan.id, customer!.id, bill.payments(), info)
        : sellVoucher(campaign!.id, bill.payments(), { ...info, buyer: buyerName ? { customerId: customer?.id, name: buyerName } : undefined })
      if ('error' in res) return void toast.error(res.error)
      setSent(true)
      sold(res.orderId)
    })

  return (
    <Checkout
      bill={bill}
      note={payNote}
      onNote={setPayNote}
      sent={sent}
      onConfirm={submit}
      header={
        <>
          <Button variant="outline" onClick={back}><ArrowLeft /> แก้ไขรายการ</Button>
          <h1 className="text-xl font-bold">ชำระเงินค่า{typeLabel[plan ? 'package' : 'voucher']}</h1>
          <p className="text-sm text-ink/60">{thaiDate(order.date)}</p>
        </>
      }
    >
      <section className={card} aria-label="รายการที่ซื้อ">
        <p className="mb-2 text-sm text-ink/70">{buyerName ? `${plan ? 'ลูกค้า' : 'ผู้ซื้อ'} ${plan ? customer!.nickname : buyerName}` : 'ลูกค้าไม่ระบุชื่อ'}{phone && ` · โทร ${phone}`}</p>
        {note && <p className="mb-2 rounded-lg bg-honey-100 px-3 py-2 text-sm">{note}</p>}
        <div className="flex justify-between gap-3">
          <div>
            <p>{item.name}</p>
            <p className="text-sm text-ink/60">{what(item)} · หมดอายุ {thaiDate(addDays(order.date, item.validityDays))}</p>
          </div>
          <span className="font-medium tabular-nums">฿{baht(item.price)}</span>
        </div>
      </section>
    </Checkout>
  )
}
