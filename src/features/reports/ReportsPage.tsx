import { CircleDollarSign, Download, ThumbsUp } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { addDays, baht, hhmm, itemTotal, paymentStatus, thaiDateShort, todayISO } from '@/lib/format'
import { methodLabel, paymentLabel, statusLabel } from '@/lib/labels'
import { buildReport, FIRST_HOUR, type ItemRow } from '@/lib/report'
import { downloadCsv, useDataTable, type Column } from '@/lib/table'
import { itemName } from '@/lib/wage'
import { useStore } from '../../mock/store'
import { RangePicker } from '../history/RangePicker'
import { BarList, ColumnChart } from './charts'

const seg = 'px-3 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900'
const days = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']
const MON_FIRST = [1, 2, 3, 4, 5, 6, 0]
const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : '0%')
const money = (s: number) => `฿${baht(Math.round(s / 100) * 100)}`

interface CsvRow extends ItemRow {
  channel: string
  staff: string
  name: string
  commission: number
}
// ไฟล์ดาวน์โหลด: 1 แถว = 1 รายการบริการ (เทียบชีต "ภาพรวม" ของระบบเก่า เฉพาะคอลัมน์ที่ระบบเรามีข้อมูล)
const csvColumns: Column<CsvRow>[] = [
  { key: 'date', label: 'วันที่', sort: (r) => r.order.date, csv: (r) => r.order.date, cell: (r) => r.order.date },
  { key: 'time', label: 'เวลา', sort: (r) => r.item.start, csv: (r) => hhmm(r.item.start), cell: (r) => hhmm(r.item.start) },
  { key: 'no', label: 'เลขออเดอร์', sort: (r) => r.order.orderNo, csv: (r) => r.order.orderNo, cell: (r) => r.order.orderNo },
  { key: 'channel', label: 'ช่องทางจอง', sort: (r) => r.channel, csv: (r) => r.channel, cell: () => null },
  { key: 'guest', label: 'ลูกค้า', sort: (r) => r.guest, csv: (r) => r.guest, cell: (r) => r.guest },
  { key: 'phone', label: 'เบอร์โทร', sort: (r) => r.order.phone ?? '', csv: (r) => r.order.phone ?? '', cell: () => null },
  { key: 'service', label: 'รายการ', sort: (r) => r.item.serviceId, csv: (r) => r.name, cell: () => null },
  { key: 'minutes', label: 'เวลาบริการ (นาที)', sort: (r) => r.item.duration, csv: (r) => r.item.duration, cell: () => null },
  { key: 'price', label: 'ราคา (บาท)', sort: (r) => itemTotal(r.item), csv: (r) => itemTotal(r.item) / 100, cell: () => null },
  { key: 'staff', label: 'หมอนวด', sort: (r) => r.staff, csv: (r) => r.staff, cell: () => null },
  { key: 'commission', label: 'ค่ามือ (บาท)', sort: (r) => r.commission, csv: (r) => r.commission / 100, cell: () => null },
  { key: 'request', label: 'รีเควส', sort: (r) => Number(r.item.isRequest), csv: (r) => (r.item.isRequest ? 'ใช่' : ''), cell: () => null },
  { key: 'status', label: 'สถานะ', sort: (r) => r.order.status, csv: (r) => statusLabel[r.order.status], cell: () => null },
  { key: 'pay', label: 'การชำระ', sort: (r) => r.order.id, csv: (r) => paymentLabel[paymentStatus(r.order)], cell: () => null },
]

export function ReportsPage() {
  const { orders, staff, wages, loadWages, canManage, channels, services: catalog, customers, customerPackages, shifts, shift } = useStore()
  useEffect(() => {
    if (canManage) void loadWages().then((e) => e && toast.error(e))
    // โหลดครั้งเดียวตอนเปิดหน้า
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage])
  const today = todayISO()
  const [range, setRange] = useState({ from: addDays(today, -6), to: today })
  const [by, setBy] = useState<'count' | 'revenue'>('count')
  const [dayMode, setDayMode] = useState<'weekday' | 'date'>('weekday')

  const r = buildReport({ orders, wageDays: wages?.days ?? [], services: catalog, channels, customers, packages: customerPackages, shifts: shift ? [...shifts, shift] : shifts, ...range, today })
  const commissionOf = new Map(wages?.days.flatMap((d) => d.items.map((i) => [i.id, i.commission] as const)))
  const csvRows: CsvRow[] = r.itemRows.map((x) => ({ ...x, channel: channels.find((c) => c.id === x.order.channelId)?.name ?? '', staff: staff.find((s) => s.id === x.item.staffId)?.nickname ?? '', name: itemName(x.item, catalog), commission: commissionOf.get(x.item.id) ?? 0 }))
  const table = useDataTable(canManage ? csvColumns : csvColumns.filter((c) => c.key !== 'commission'), csvRows, { storageKey: 'thaispine.report.hidden', sortKey: 'date', tieKey: 'time' })

  const svcTotal = r.services.reduce((s, x) => s + x[by], 0)
  const services = [...r.services].sort((a, b) => b[by] - a[by])
  const chTotal = r.channels.reduce((s, x) => s + x.count, 0)
  const c = r.customers
  const perDay = dayMode === 'weekday'
  const dayData = perDay
    ? MON_FIRST.map((w) => ({ label: days[w], revenue: r.weekdays[w].revenue, bills: r.weekdays[w].bills }))
    : r.perDay.map((d) => ({ label: thaiDateShort(d.date).split(' ').slice(0, 2).join(' '), revenue: d.revenue, bills: d.bills }))
  const dayToggle = (
    <ToggleGroup type="single" variant="outline" spacing={0} value={dayMode} onValueChange={(v) => v && setDayMode(v as typeof dayMode)} aria-label="มุมมองกราฟ">
      <ToggleGroupItem value="weekday" className={seg}>เฉลี่ยตามวันในสัปดาห์</ToggleGroupItem>
      <ToggleGroupItem value="date" className={seg}>รายวัน</ToggleGroupItem>
    </ToggleGroup>
  )
  // แถวสัดส่วน: "ไม่ระบุ" ไปท้ายสุดและไม่ถูกเน้น ที่เหลือเรียงมากไปน้อย
  const demoRows = (list: { label: string; count: number }[]) =>
    [...list]
      .sort((a, b) => Number(a.label === 'ไม่ระบุ') - Number(b.label === 'ไม่ระบุ') || b.count - a.count)
      .map((x) => ({ label: x.label, value: x.count, text: `${x.count} (${pct(x.count, c.unique)})`, muted: x.label === 'ไม่ระบุ' }))

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-5">
        <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold">รายงาน</h1>
          <RangePicker from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
          <Button className="ml-auto" disabled={!csvRows.length || (canManage && !wages)} onClick={() => downloadCsv(`report_${range.from}_${range.to}.csv`, table)}>
            <Download /> ดาวน์โหลดข้อมูล
          </Button>
        </header>

        {/* ตัวเลขสรุป */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card head="รายรับทั้งหมด" value={money(r.revenue)} sub="ตามวันที่ใช้บริการ ไม่รวมยกเลิก/ไม่มา/คืนเงิน" tone="bg-leaf-600">
            <Line label="รายรับจากการใช้บริการ" value={money(r.serviceRevenue)} />
            <Line label="รายรับบริการเสริม" value={money(r.addonRevenue)} />
            <Line label="ยอดขายสินค้า" value={money(r.productRevenue)} />
            <Line label="ยอดขายแพ็กเกจ" value={money(r.packageRevenue)} />
            <Line label="ยอดขายวอเชอร์" value={money(r.voucherRevenue)} />
            <Line label="ส่วนลด (โปร/แพ็กเกจ/วอเชอร์แจก)" value={r.discountTotal ? `−${money(r.discountTotal)}` : money(0)} />
            <Line label="หักยอดตัดแพ็กเกจ/วอเชอร์ (นับตอนขายแล้ว)" value={r.packageRedeemed ? `−${money(r.packageRedeemed)}` : money(0)} />
            <Line label="รายรับแคชเชียร์ (นำเงินเข้า)" value={money(r.cashIn)} />
            <Line label="ทิป" value={money(r.tips)} />
          </Card>

          <div className="space-y-4">
            <section className="rounded-xl border border-wood-100 bg-white p-4" aria-label="จำนวนบิล">
              <h2 className="text-sm text-ink/60">จำนวนบิลบริการทั้งหมด</h2>
              <p className="text-xl font-semibold">{r.bills} บิล <span className="text-base font-normal text-ink/60">({r.pax} คน)</span></p>
              <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                <p><span className="block text-ink/60">ราคาเฉลี่ยต่อบิล</span><b>{money(r.bills ? r.serviceRevenue / r.bills : 0)}</b></p>
                <p><span className="block text-ink/60">ราคาเฉลี่ยต่อคน</span><b>{money(r.pax ? r.serviceRevenue / r.pax : 0)}</b></p>
              </div>
            </section>
            <Card head="เงินเข้า" value={money(r.paid)} sub="ตามยอดที่ชำระ (รวมทิป) จัดกลุ่มด้วยวันที่ของออเดอร์" tone="bg-wood-800">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {(Object.keys(methodLabel) as (keyof typeof methodLabel)[]).map((m) => (
                  <p key={m} className="text-sm"><span className="block text-ink/60">{methodLabel[m]}</span><b className="tabular-nums">{money(r.byMethod[m])}</b></p>
                ))}
              </div>
            </Card>
          </div>

          <div className={`grid gap-4 ${canManage ? 'grid-rows-2' : ''}`}>
            {canManage && (
              <Card head="ต้นทุนบริการ" value={wages ? money(r.commissionCost) : '…'} tone="bg-honey-600">
                <Line label="ค่ามือหมอนวด (รวมส่วนต่างประกันมือ)" value={wages ? money(r.commissionCost) : '…'} />
              </Card>
            )}
            <Card head="รายจ่ายอื่น ๆ" value={money(r.cashOut)} tone="bg-honey-600">
              <Line label="รายจ่ายแคชเชียร์ (นำเงินออก ไม่รวมทิป)" value={money(r.cashOut)} />
            </Card>
          </div>
        </div>

        {/* บริการ + ช่วงเวลา */}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Panel
            title="บริการยอดนิยม"
            action={
              <ToggleGroup type="single" variant="outline" spacing={0} value={by} onValueChange={(v) => v && setBy(v as typeof by)} aria-label="เรียงตาม">
                <ToggleGroupItem value="count" className={seg}><ThumbsUp /> จำนวน</ToggleGroupItem>
                <ToggleGroupItem value="revenue" className={seg}><CircleDollarSign /> รายได้</ToggleGroupItem>
              </ToggleGroup>
            }
          >
            <div className="mb-2 flex justify-between text-sm font-medium">
              <span>ทั้งหมด</span>
              <span className="tabular-nums">{r.services.reduce((s, x) => s + x.count, 0)} ครั้ง · {money(r.serviceRevenue)}</span>
            </div>
            <BarList
              rows={services.map((s) => ({
                label: s.label,
                value: s[by],
                text: by === 'count' ? `${s.count} ครั้ง` : money(s.revenue),
                title: `${s.label}: ${s.count} ครั้ง · ${money(s.revenue)} (${pct(s[by], svcTotal)})`,
              }))}
            />
          </Panel>
          <Panel title="จำนวนลูกค้าตามช่วงเวลา" hint="คนที่เริ่มบริการในแต่ละชั่วโมง">
            <ColumnChart
              summary={`จำนวนลูกค้าตามชั่วโมง สูงสุด ${Math.max(...r.hours)} คน`}
              ticks={(v) => `${+v.toFixed(1)}`}
              data={r.hours.map((n, i) => ({ label: `${FIRST_HOUR + i}`, value: n, title: `${FIRST_HOUR + i}.00 น. · ${n} คน` }))}
            />
          </Panel>
        </div>

        {/* ช่องทาง + ยกเลิก */}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Panel title="ช่องทางการจอง">
            <div className="mb-2 flex justify-between text-sm font-medium">
              <span>ทั้งหมด</span>
              <span className="tabular-nums">{chTotal} บิล · {money(r.serviceRevenue)}</span>
            </div>
            <BarList
              rows={r.channels.map((x) => ({ label: x.label, value: x.count, text: `${x.count} บิล`, title: `${x.label}: ${x.count} บิล (${pct(x.count, chTotal)}) · ${money(x.revenue)}` }))}
            />
          </Panel>
          <Panel title="ยกเลิกและไม่มา" hint="จำนวนออเดอร์">
            <BarList
              empty="ไม่มียกเลิกหรือไม่มาในช่วงนี้"
              rows={[
                ...r.cancelReasons.map((x) => ({ label: `ยกเลิก: ${x.label}`, value: x.count, text: `${x.count}` })),
                ...(c.noShow ? [{ label: 'ไม่มา', value: c.noShow, text: `${c.noShow}` }] : []),
              ].sort((a, b) => b.value - a.value)}
            />
          </Panel>
        </div>

        {/* ยอดขายตามวัน */}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Panel title={perDay ? 'ยอดขายเฉลี่ยตามวันในสัปดาห์' : 'ยอดขายรายวัน'} action={dayToggle}>
            <ColumnChart
              summary={perDay ? 'ยอดขายเฉลี่ยตามวันในสัปดาห์' : 'ยอดขายรายวัน'}
              ticks={(v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : `${v}`)}
              data={dayData.map((d) => ({ label: d.label, value: d.revenue / 100, title: `${d.label}: ${money(d.revenue)}` }))}
            />
          </Panel>
          <Panel title={perDay ? 'จำนวนบิลเฉลี่ยตามวันในสัปดาห์' : 'จำนวนบิลรายวัน'} action={dayToggle}>
            <ColumnChart
              summary={perDay ? 'จำนวนบิลเฉลี่ยตามวันในสัปดาห์' : 'จำนวนบิลรายวัน'}
              ticks={(v) => `${+v.toFixed(1)}`}
              data={dayData.map((d) => ({ label: d.label, value: d.bills, title: `${d.label}: ${+d.bills.toFixed(1)} บิล` }))}
            />
          </Panel>
        </div>

        {/* ลูกค้า */}
        <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
          <Panel title="ลูกค้า" hint="ยูนีค = ลูกค้าที่บันทึกชื่อนับครั้งเดียว + แขกไม่ระบุชื่อคนละคน">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between text-base font-semibold"><dt>ลูกค้ายูนีค</dt><dd className="tabular-nums">{c.unique}</dd></div>
              <Stat label="ลูกค้าใหม่ (มาครั้งแรกในช่วงนี้)" n={c.fresh} total={c.unique} />
              <Stat label="ลูกค้าเก่า" n={c.returning} total={c.unique} />
              <Stat label="ไม่ระบุชื่อ" n={c.anonymous} total={c.unique} />
              <Stat label="ลูกค้าที่มีแพ็กเกจ" n={c.withPackage} />
              <Stat label="ไม่มา" n={c.noShow} />
              <Stat label="ลูกค้ายกเลิก" n={c.cancelled} />
            </dl>
          </Panel>
          {([['เพศ', r.gender], ['ช่วงอายุ', r.age], ['สัญชาติ', r.nationality]] as const).map(([title, list]) => (
            <Panel key={title} title={title}>
              <BarList rows={demoRows(list)} />
            </Panel>
          ))}
        </div>

        <p className="mt-4 text-xs text-ink/50">ยังไม่รวม: แพ็กเกจ วอเชอร์ สินค้า ส่วนลด ค่าคอมเอเจนซี่ ค่าธรรมเนียมชำระเงิน และ VAT (ระบบยังไม่มีข้อมูล)</p>
      </div>
    </div>
  )
}

function Card({ head, value, sub, tone, children }: { head: string; value: string; sub?: string; tone: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-wood-100 bg-white" aria-label={head}>
      <header className={`${tone} px-4 py-2.5 text-white`}>
        <p className="flex items-baseline justify-between gap-3"><span className="font-medium">{head}</span><span className="text-lg font-semibold tabular-nums">{value}</span></p>
        {sub && <p className="text-xs text-white">{sub}</p>}
      </header>
      <div className="space-y-1.5 p-4">{children}</div>
    </section>
  )
}

const Line = ({ label, value }: { label: string; value: string }) => (
  <p className="flex justify-between gap-3 text-sm"><span>{label}</span><span className="tabular-nums">{value}</span></p>
)

function Panel({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-wood-100 bg-white p-4" aria-label={title}>
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </header>
      {hint && <p className="-mt-2 mb-2 text-xs text-ink/70">{hint}</p>}
      {children}
    </section>
  )
}

const Stat = ({ label, n, total }: { label: string; n: number; total?: number }) => (
  <div className="flex justify-between gap-3"><dt>{label}</dt><dd className="tabular-nums">{n}{total !== undefined && <span className="text-ink/70"> ({pct(n, total)})</span>}</dd></div>
)
