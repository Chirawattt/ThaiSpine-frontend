import { Check, Clock, HandCoins, History, Printer, Search, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { StaffAvatar } from '@/components/StaffAvatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { addDays, baht, hhmm, thaiDate, thaiDateShort, todayISO } from '@/lib/format'
import { typeOf } from '@/lib/staff'
import { itemName, rateOf, wageDays } from '@/lib/wage'
import { useStore } from '../../mock/store'
import { DateNav } from '../board/DateNav'
import { RangePicker } from '../history/RangePicker'
import { PrintModal } from './PrintModal'

const seg = 'px-3.5 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900'
// จอกว้าง: ทั้งสาม panel สูงเต็มพื้นที่ที่เหลือ เลื่อนในตัวเอง
const panel = 'rounded-xl border border-wood-100 bg-white p-4 lg:h-full lg:overflow-auto'
const hours = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} ชม.`

export function WagesPage() {
  const { orders, staff, staffTypes, commissionRules, services, wageClears, clearWages } = useStore()
  const today = todayISO()
  const [tab, setTab] = useState<'pending' | 'history'>('pending')
  const [until, setUntil] = useState(today)
  const [range, setRange] = useState({ from: addDays(today, -29), to: today })
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [printing, setPrinting] = useState(false)

  const clearOf = new Map(wageClears.flatMap((c) => c.keys.map((k) => [k, c] as const)))
  const pending = tab === 'pending'
  const rows = staff.map((s) => {
    const days = wageDays(orders, s, services, staffTypes, commissionRules).filter((d) =>
      pending ? d.date <= until && !clearOf.has(d.key) : d.date >= range.from && d.date <= range.to && clearOf.has(d.key),
    )
    return { s, days, total: days.reduce((sum, d) => sum + d.payable, 0) }
  })
  const query = q.trim().toLowerCase()
  const listed = rows.filter((r) => (pending || r.days.length > 0) && r.s.nickname.toLowerCase().includes(query))

  const chosen = sel ? rows.filter((r) => r.s.id === sel) : rows
  const picked = rows.find((r) => r.s.id === sel)
  const days = chosen.flatMap((r) => r.days)
  const items = days.flatMap((d) => d.items)
  const commission = days.reduce((sum, d) => sum + d.commission, 0)
  const topup = days.reduce((sum, d) => sum + d.topup, 0)
  const requestFee = days.reduce((sum, d) => sum + d.requestFee, 0)
  const total = commission + topup + requestFee
  const byService = [...items.reduce((m, i) => m.set(itemName(i, services), (m.get(itemName(i, services)) ?? 0) + 1), new Map<string, number>())].sort(([a], [b]) => a.localeCompare(b, 'th'))
  const firstDate = days.reduce((min, d) => (d.date < min ? d.date : min), today)

  const confirm = () => {
    // แยกรอบตามตัวเลือก: เลือกหมอ = รอบของคนนั้น, ไม่เลือก = ทุกคน
    clearWages({ staffId: sel, until, total, keys: days.map((d) => d.key) })
    setConfirming(false)
    toast.success(`เคลียร์ค่ามือ ${picked?.s.nickname ?? 'ทุกคน'} ฿${baht(total)} แล้ว`)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col overflow-auto p-5 lg:overflow-hidden">
        <header className="mb-4 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold">ค่ามือ</h1>
          <ToggleGroup type="single" variant="outline" spacing={0} value={tab} onValueChange={(v) => v && setTab(v as typeof tab)} aria-label="มุมมอง">
            <ToggleGroupItem value="pending" className={seg}><HandCoins /> ค่ามือค้างจ่าย</ToggleGroupItem>
            <ToggleGroupItem value="history" className={seg}><History /> ประวัติการเคลียร์</ToggleGroupItem>
          </ToggleGroup>
          {pending ? (
            <div className="flex items-center gap-1 text-sm">
              เคลียร์ถึงวันที่
              <DateNav date={until} onChange={setUntil} />
            </div>
          ) : (
            <RangePicker from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
          )}
          <Button variant="outline" className="ml-auto" onClick={() => setPrinting(true)}><Printer /> พิมพ์รายการค่ามือหมอ</Button>
        </header>

        <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[17rem_minmax(0,1fr)_21rem] lg:grid-rows-[minmax(0,1fr)]">
          {/* ซ้าย: เลือกหมอ */}
          <section className={panel} aria-label="หมอนวด">
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
              <Input className="pl-9" placeholder="ค้นหาหมอนวด" aria-label="ค้นหาหมอนวด" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <button
              className={`mb-3 flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 text-left hover:bg-wood-50 ${sel === null ? 'border-wood-600 bg-wood-50' : 'border-transparent'}`}
              onClick={() => setSel(null)}
            >
              <Users className="size-5 text-wood-600" aria-hidden />
              <span className="flex-1 font-medium">ทุกคน</span>
              {pending && <Owed amount={rows.reduce((sum, r) => sum + r.total, 0)} />}
            </button>
            {staffTypes.map((t) => {
              const group = listed.filter((r) => r.s.typeId === t.id)
              return group.length === 0 ? null : (
                <div key={t.id} className="mb-3">
                  <h2 className="mb-1 px-1 text-xs font-medium text-ink/55">{t.name}</h2>
                  {group.map((r) => (
                    <button
                      key={r.s.id}
                      className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-2 text-left hover:bg-wood-50 ${sel === r.s.id ? 'border-wood-600 bg-wood-50' : 'border-transparent'}`}
                      onClick={() => setSel(r.s.id)}
                    >
                      <StaffAvatar name={r.s.nickname} photo={r.s.photo} />
                      <span className="flex-1 font-medium">{r.s.nickname}</span>
                      {pending && r.total > 0 && <Owed amount={r.total} />}
                    </button>
                  ))}
                </div>
              )
            })}
            {listed.length === 0 && <p className="py-6 text-center text-sm text-ink/55">ไม่พบหมอนวด</p>}
          </section>

          {/* กลาง: รายวัน */}
          <section className={panel} aria-label="ประวัติการให้บริการ">
            <h2 className="mb-3 font-semibold">ประวัติการให้บริการ</h2>
            {!picked ? (
              <Empty title="เลือกหมอนวดทางซ้าย" hint="เพื่อดูค่ามือแยกรายวัน" />
            ) : days.length === 0 ? (
              <Empty title={pending ? 'ไม่มีค่ามือค้างจ่าย' : 'ไม่พบรายการที่เคลียร์แล้ว'} hint={pending ? 'ถึงวันที่ที่เลือก เคลียร์ครบแล้ว หรือยังไม่มีงานที่เสร็จ' : 'ลองเปลี่ยนช่วงวันที่'} />
            ) : (
              <ul className="space-y-4">
                {days.map((d) => {
                  const c = clearOf.get(d.key)
                  return (
                    <li key={d.key}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-wood-100 pb-1.5">
                        <span className="rounded-full bg-wood-100 px-2.5 py-0.5 text-sm font-medium text-wood-900">{thaiDate(d.date)}</span>
                        <span className="text-sm">ค่ามือที่ต้องจ่าย <b className="text-base text-wood-800">฿{baht(d.payable)}</b></span>
                      </div>
                      <p className="mt-1 text-right text-xs text-ink/55">
                        ประกันมือต่อวัน ฿{baht(typeOf(staffTypes, picked.s)?.guarantee ?? 0)} · ค่ามือรวม ฿{baht(d.commission)}
                        {d.topup > 0 && <> · เติมให้ถึงประกัน ฿{baht(d.topup)}</>}
                        {d.requestFee > 0 && <> · ค่ารีเควส ฿{baht(d.requestFee)}</>}
                      </p>
                      <ul className="mt-1 divide-y divide-wood-100/70">
                        {d.items.map((i) => (
                          <li key={i.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                            <span>
                              <span className="mr-2 text-ink/50">{hhmm(i.start)}</span>
                              {itemName(i, services)}
                              {i.addons?.map((a) => <span key={a.id} className="ml-1 text-ink/60">+ {a.name}</span>)}
                              {i.isRequest && <span className="ml-2 rounded-full bg-honey-100 px-1.5 text-xs text-honey-500">รีเควส</span>}
                            </span>
                            <span className="tabular-nums">{baht(rateOf(i, services, { rules: commissionRules, staff }))}</span>
                          </li>
                        ))}
                      </ul>
                      {c && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-leaf-600">
                          <Check className="size-3.5" aria-hidden /> เคลียร์รอบ {thaiDateShort(c.date)} {hhmm(c.at)} น. (ยอดรอบ ฿{baht(c.total)})
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* ขวา: แยกตามบริการ + สรุป */}
          <section className={`${panel} flex flex-col`} aria-label="สรุป">
            <h2 className="font-semibold">รายการแยกตามบริการ</h2>
            <p className="mb-2 flex items-center justify-between text-sm">
              <span className="text-ink/60">{picked ? picked.s.nickname : 'ทุกคน'}</span>
              <span className="flex items-center gap-1 font-medium text-wood-800">
                <Clock className="size-4" aria-hidden /> {items.length} ครั้ง {hours(items.reduce((sum, i) => sum + i.duration, 0))}
              </span>
            </p>
            <ul className="mb-4 min-h-24 flex-1 divide-y divide-wood-100/70 overflow-auto text-sm">
              {byService.map(([name, n]) => (
                <li key={name} className="flex justify-between py-1.5">
                  <span>{name}</span>
                  <span className="tabular-nums">{n} ครั้ง</span>
                </li>
              ))}
              {byService.length === 0 && <li className="py-3 text-center text-ink/55">ยังไม่มีรายการ</li>}
            </ul>

            <dl className="space-y-1.5 rounded-xl bg-wood-50 p-4 text-sm">
              {picked && <Line label="ประกันมือต่อวัน" value={typeOf(staffTypes, picked.s)?.guarantee ?? 0} />}
              <Line label="ค่ามือ" value={commission} />
              <Line label="ส่วนต่างประกันมือ" value={topup} />
              <Line label="ค่ารีเควส" value={requestFee} />
              <div className="flex items-baseline justify-between border-t border-wood-200 pt-2 text-base font-semibold text-wood-800">
                <dt>{pending ? 'ค่ามือที่ต้องจ่าย' : 'จ่ายแล้วรวม'}</dt>
                <dd className="tabular-nums">฿{baht(total)}</dd>
              </div>
            </dl>
            {pending && (
              <Button className="mt-3 w-full" disabled={total === 0} onClick={() => setConfirming(true)}>
                <HandCoins /> เคลียร์ค่ามือ
              </Button>
            )}
          </section>
        </div>
      </div>

      {printing && <PrintModal onClose={() => setPrinting(false)} />}
      {confirming && (
        <Modal title="ยืนยันการเคลียร์ค่ามือ" onClose={() => setConfirming(false)}>
          <div className="space-y-2 px-5 py-4 text-sm">
            <p>หมอนวด: <b className={picked ? '' : 'text-danger'}>{picked?.s.nickname ?? 'ทุกคน'}</b></p>
            <p>ตั้งแต่วันที่: {thaiDateShort(firstDate)} – {thaiDateShort(until)} ({days.length} วัน)</p>
            <p className="text-base">ยอดที่ต้องจ่าย: <b className="text-wood-800">฿{baht(total)}</b></p>
            <p className="text-ink/55">เคลียร์แล้วยกเลิกไม่ได้ ค่ามือของวันเหล่านี้จะย้ายไปอยู่ในประวัติการเคลียร์</p>
          </div>
          <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
            <Button variant="outline" onClick={() => setConfirming(false)}>ยกเลิก</Button>
            <Button onClick={confirm}><Check /> เคลียร์ค่ามือ</Button>
          </footer>
        </Modal>
      )}
    </div>
  )
}

const Owed = ({ amount }: { amount: number }) =>
  amount > 0 ? <span className="rounded bg-danger px-1.5 py-0.5 text-xs font-medium text-white">ค้างจ่าย ฿{baht(amount)}</span> : null

const Line = ({ label, value }: { label: string; value: number }) => (
  <div className="flex justify-between">
    <dt>{label}</dt>
    <dd className="tabular-nums">{baht(value)}</dd>
  </div>
)

const Empty = ({ title, hint }: { title: string; hint: string }) => (
  <div className="rounded-xl border border-dashed border-wood-200 px-6 py-10 text-center">
    <p className="font-medium">{title}</p>
    <p className="mt-1 text-sm text-ink/60">{hint}</p>
  </div>
)
