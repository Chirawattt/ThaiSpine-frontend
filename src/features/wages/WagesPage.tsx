import { Check, Clock, HandCoins, History, Printer, Search, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { StaffAvatar } from '@/components/StaffAvatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { addDays, baht, hhmm, thaiDate, thaiDateShort, todayISO } from '@/lib/format'
import { typeOf } from '@/lib/staff'
import { itemName } from '@/lib/wage'
import { useStore } from '../../mock/store'
import { DateNav } from '../board/DateNav'
import { RangePicker } from '../history/RangePicker'
import type { Staff, WageClear, WageDay, Wages } from '../../types'
import { PrintModal } from './PrintModal'

const seg = 'px-3.5 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900'
// จอกว้าง: ทั้งสาม panel สูงเต็มพื้นที่ที่เหลือ เลื่อนในตัวเอง
const panel = 'rounded-xl border border-wood-100 bg-white p-4 lg:h-full lg:overflow-auto'
const hours = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} ชม.`
const due = (d: WageDay) => d.payable - d.paid
const sum = <T,>(list: T[], of: (v: T) => number) => list.reduce((s, v) => s + of(v), 0)

export function WagesPage() {
  const { wages, loadWages, canManage } = useStore()
  useEffect(() => {
    if (canManage) void loadWages().then((e) => e && toast.error(e))
    // โหลดครั้งเดียวตอนเปิดหน้า
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage])

  if (!canManage || !wages) {
    return <p className="p-10 text-center text-ink/60">{canManage ? 'กำลังโหลด…' : 'ค่ามือดูได้เฉพาะเจ้าของและผู้จัดการ'}</p>
  }
  return <Page wages={wages} />
}

function Page({ wages }: { wages: Wages }) {
  const { staff, staffTypes, services, clearWages, voidWageClear, cancelAttendance } = useStore()
  const today = todayISO()
  const [tab, setTab] = useState<'pending' | 'history'>('pending')
  const [until, setUntil] = useState(today)
  const [range, setRange] = useState({ from: addDays(today, -29), to: today })
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [voiding, setVoiding] = useState<WageClear | null>(null)
  const [cancelling, setCancelling] = useState<WageDay | null>(null)

  const pending = tab === 'pending'
  const rounds = wages.clears.filter((c) => c.date >= range.from && c.date <= range.to).reverse()
  const rows = staff.map((s) => {
    const days = wages.days.filter((d) => d.staffId === s.id && d.date <= until && due(d) !== 0)
    const paid = rounds.filter((c) => c.staffId === s.id)
    return { s, days, paid, total: sum(days, due) }
  })
  const query = q.trim().toLowerCase()
  const listed = rows.filter((r) => (pending || r.paid.length > 0) && r.s.nickname.toLowerCase().includes(query))

  const chosen = sel ? rows.filter((r) => r.s.id === sel) : rows
  const picked = rows.find((r) => r.s.id === sel)
  const nickname = (id: string | null) => staff.find((s) => s.id === id)?.nickname

  // รอบเคลียร์: เฉพาะคนที่มียอดเป็นบวก (คนที่ติดลบรอหักกับงานรอบหน้า)
  const targets = chosen.filter((r) => r.total > 0)
  const total = sum(targets, (r) => r.total)
  const days = targets.flatMap((r) => r.days)
  // ยอดแยกต้องรวมได้เท่ายอดรวม: "ทุกคน" = เฉพาะคนที่จะจ่าย, เลือกคนเดียว = ของคนนั้น (รวมที่ติดลบ)
  const shown = picked ? picked.days : days
  const items = shown.flatMap((d) => d.items)
  const byService = [...items.reduce((m, i) => m.set(itemName(i, services), (m.get(itemName(i, services)) ?? 0) + 1), new Map<string, number>())].sort(([a], [b]) => a.localeCompare(b, 'th'))
  const firstDate = days.reduce((min, d) => (d.date < min ? d.date : min), until)
  const paidTotal = sum(chosen.flatMap((r) => r.paid).filter((c) => !c.voided), (c) => c.total)

  // งานที่ยังไม่นับ: ของหมอที่เลือก + ที่ไม่ได้ระบุหมอ
  const open = wages.open.filter((o) => o.date <= until && (sel === null || o.staffId === sel || o.staffId === null))
  const waiting = open.filter((o) => o.staffId !== null)
  const unassigned = open.filter((o) => o.staffId === null)

  const run = async (call: Promise<string | null>, done: string) => {
    const error = await call
    if (error) toast.error(error)
    else toast.success(done)
  }
  const confirm = () => {
    setConfirming(false)
    void run(
      clearWages(until, targets.map((r) => ({ staffId: r.s.id, total: r.total }))),
      `บันทึกเคลียร์ค่ามือ ${picked?.s.nickname ?? 'ทุกคน'} ฿${baht(total)} แล้ว`,
    )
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
              <DateNav date={until} onChange={(d) => setUntil(d > today ? today : d)} />
            </div>
          ) : (
            <RangePicker from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
          )}
          <Button variant="outline" className="ml-auto" onClick={() => setPrinting(true)}><Printer /> พิมพ์รายการค่ามือหมอ</Button>
        </header>

        <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[15rem_minmax(0,1fr)_16rem] xl:grid-cols-[17rem_minmax(0,1fr)_21rem] lg:grid-rows-[minmax(0,1fr)]">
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
              {pending && <Owed amount={sum(rows.filter((r) => r.total > 0), (r) => r.total)} />}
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
                      {pending && <Owed amount={r.total} />}
                    </button>
                  ))}
                </div>
              )
            })}
            {listed.length === 0 && <p className="py-6 text-center text-sm text-ink/55">ไม่พบหมอนวด</p>}
          </section>

          {/* กลาง: รายวัน หรือ รอบที่เคลียร์ */}
          <section className={panel} aria-label={pending ? 'ค่ามือรายวัน' : 'รอบที่เคลียร์'}>
            <h2 className="mb-3 font-semibold">{pending ? 'ประวัติการให้บริการ' : 'รอบที่เคลียร์'}</h2>
            {!pending ? (
              <Rounds rounds={chosen.flatMap((r) => r.paid).sort((a, b) => Number(b.id) - Number(a.id))} nickname={nickname} onVoid={setVoiding} />
            ) : !picked ? (
              <Empty title="เลือกหมอนวดทางซ้าย" hint="เพื่อดูค่ามือแยกรายวัน" />
            ) : picked.days.length === 0 ? (
              <Empty title="ไม่มีค่ามือค้างจ่าย" hint="ถึงวันที่ที่เลือก เคลียร์ครบแล้ว หรือยังไม่มีงานที่เริ่ม" />
            ) : (
              <ul className="space-y-4">
                {picked.days.map((d) => (
                  <DayCard key={d.date} d={d} staff={picked.s} onCancel={() => setCancelling(d)} />
                ))}
              </ul>
            )}
          </section>

          {/* ขวา: แยกตามบริการ + สรุป */}
          <section className={`${panel} flex flex-col`} aria-label="สรุป">
            <h2 className="font-semibold">{pending ? 'รายการแยกตามบริการ' : 'สรุป'}</h2>
            <p className="mb-2 flex items-center justify-between text-sm">
              <span className="text-ink/60">{picked ? picked.s.nickname : 'ทุกคน'}</span>
              {pending && (
                <span className="flex items-center gap-1 font-medium text-wood-800">
                  <Clock className="size-4" aria-hidden /> {items.length} ครั้ง {hours(sum(items, (i) => i.duration))}
                </span>
              )}
            </p>
            {pending ? (
              <>
                <ul className="mb-4 min-h-24 flex-1 divide-y divide-wood-100/70 overflow-auto text-sm">
                  {byService.map(([name, n]) => (
                    <li key={name} className="flex justify-between py-1.5">
                      <span>{name}</span>
                      <span className="tabular-nums">{n} ครั้ง</span>
                    </li>
                  ))}
                  {byService.length === 0 && <li className="py-3 text-center text-ink/55">ยังไม่มีรายการ</li>}
                </ul>
                {(waiting.length > 0 || unassigned.length > 0) && (
                  <div className="mb-3 space-y-1 rounded-lg bg-honey-100 px-3 py-2 text-xs">
                    {waiting.length > 0 && <p>ยังไม่นับ (ยังไม่เริ่มและยังไม่จ่าย): {waiting.map((o) => `#${o.orderNo}${sel ? '' : ` ${nickname(o.staffId)}`}`).join(', ')}</p>}
                    {unassigned.length > 0 && <p>ไม่ได้ระบุหมอ จึงไม่มีใครได้ค่ามือ: {unassigned.map((o) => `#${o.orderNo}`).join(', ')}</p>}
                  </div>
                )}
                <dl className="space-y-1.5 rounded-xl bg-wood-50 p-4 text-sm">
                  <Line label="ค่ามือ" value={sum(shown, (d) => d.commission)} />
                  <Line label="ส่วนต่างประกันมือ" value={sum(shown, (d) => d.topup)} />
                  <Line label="ค่ารีเควส" value={sum(shown, (d) => d.requestFee)} />
                  {shown.some((d) => d.paid !== 0) && <Line label="จ่ายไปแล้วของวันเหล่านี้" value={-sum(shown, (d) => d.paid)} />}
                  <div className="flex items-baseline justify-between border-t border-wood-200 pt-2 text-base font-semibold text-wood-800">
                    <dt>ค่ามือที่ต้องจ่าย</dt>
                    <dd className="tabular-nums">฿{baht(picked ? picked.total : total)}</dd>
                  </div>
                </dl>
                <Button className="mt-3 w-full" disabled={total <= 0} onClick={() => setConfirming(true)}>
                  <HandCoins /> เคลียร์ค่ามือ
                </Button>
              </>
            ) : (
              <dl className="rounded-xl bg-wood-50 p-4 text-sm">
                <div className="flex items-baseline justify-between text-base font-semibold text-wood-800">
                  <dt>จ่ายแล้วรวม</dt>
                  <dd className="tabular-nums">฿{baht(paidTotal)}</dd>
                </div>
              </dl>
            )}
          </section>
        </div>
      </div>

      {printing && <PrintModal onClose={() => setPrinting(false)} />}
      {confirming && (
        <Confirm title="ยืนยันการเคลียร์ค่ามือ" action="เคลียร์ค่ามือ" onClose={() => setConfirming(false)} onConfirm={confirm}>
          <p>หมอนวด: <b className={picked ? '' : 'text-danger'}>{picked?.s.nickname ?? `ทุกคน (${targets.length} คน)`}</b></p>
          <p>ตั้งแต่วันที่: {thaiDateShort(firstDate)} – {thaiDateShort(until)}</p>
          <p className="text-base">ยอดที่ต้องจ่าย: <b className="text-wood-800">฿{baht(total)}</b></p>
          {open.length > 0 && <p className="text-danger">มี {open.length} คิวที่ยังไม่นับในรอบนี้</p>}
          <p className="text-ink/55">บันทึกว่าจ่ายแล้วเท่านั้น ไม่หักเงินในลิ้นชัก · กดผิดยกเลิกรอบได้ในประวัติ</p>
        </Confirm>
      )}
      {voiding && (
        <Confirm
          title="ยกเลิกรอบเคลียร์"
          action="ยกเลิกรอบนี้"
          onClose={() => setVoiding(null)}
          onConfirm={() => {
            setVoiding(null)
            void run(voidWageClear(voiding.id), 'ยกเลิกรอบแล้ว ยอดกลับไปค้างจ่าย')
          }}
        >
          <p>{nickname(voiding.staffId)} · {thaiDateShort(voiding.date)} {hhmm(voiding.at)} น.</p>
          <p className="text-base">ยอดรอบ: <b className="text-wood-800">฿{baht(voiding.total)}</b></p>
          <p className="text-ink/55">ใช้เมื่อกดเคลียร์ผิด ยอดของรอบนี้จะกลับไปเป็นค้างจ่าย</p>
        </Confirm>
      )}
      {cancelling && (
        <Confirm
          title="ยกเลิกการเข้างาน"
          action="ยกเลิกการเข้างาน"
          onClose={() => setCancelling(null)}
          onConfirm={() => {
            setCancelling(null)
            void run(cancelAttendance(cancelling.staffId, cancelling.date), 'ยกเลิกการเข้างานแล้ว')
          }}
        >
          <p>{nickname(cancelling.staffId)} · {thaiDate(cancelling.date)}</p>
          <p className="text-ink/55">ใช้เมื่อกดเข้างานผิด ประกันมือ ฿{baht(cancelling.guarantee)} ของวันนี้จะหายไป</p>
        </Confirm>
      )}
    </div>
  )
}

function DayCard({ d, staff, onCancel }: { d: WageDay; staff: Staff; onCancel: () => void }) {
  const { services, staffTypes } = useStore()
  return (
    <li>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-wood-100 pb-1.5">
        <span className="rounded-full bg-wood-100 px-2.5 py-0.5 text-sm font-medium text-wood-900">{thaiDate(d.date)}</span>
        <span className="text-sm">ค่ามือที่ต้องจ่าย <b className="text-base text-wood-800">฿{baht(due(d))}</b></span>
      </div>
      <p className="mt-1 text-right text-xs text-ink/55">
        {d.attended && <>ประกันมือต่อวัน ฿{baht(d.guarantee)} · </>}ค่ามือรวม ฿{baht(d.commission)}
        {d.topup > 0 && <> · เติมให้ถึงประกัน ฿{baht(d.topup)}</>}
        {d.requestFee > 0 && <> · ค่ารีเควส ฿{baht(d.requestFee)}</>}
        {d.paid !== 0 && <> · ยอดทั้งวัน ฿{baht(d.payable)} จ่ายแล้ว ฿{baht(d.paid)}</>}
      </p>
      {!d.attended && (typeOf(staffTypes, staff)?.guarantee ?? 0) > 0 && <p className="mt-1 text-right text-xs text-danger">ไม่ได้กดเข้างาน จึงไม่ได้ประกันมือ</p>}
      <ul className="mt-1 divide-y divide-wood-100/70">
        {d.items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
            <span>
              <span className="mr-2 text-ink/50">{hhmm(i.start)}</span>
              {itemName(i, services)}
              {i.addons.map((a, n) => <span key={n} className="ml-1 text-ink/60">+ {a}</span>)}
              {i.isRequest && <span className="ml-2 rounded-full bg-honey-100 px-1.5 text-xs text-honey-500">รีเควส</span>}
            </span>
            <span className="tabular-nums">{baht(i.commission)}</span>
          </li>
        ))}
      </ul>
      {d.attended && d.items.length === 0 && d.paid === 0 && (
        <div className="mt-1 text-right">
          <Button variant="outline" size="sm" onClick={onCancel}>ยกเลิกการเข้างาน</Button>
        </div>
      )}
    </li>
  )
}

function Rounds({ rounds, nickname, onVoid }: { rounds: WageClear[]; nickname: (id: string) => string | undefined; onVoid: (c: WageClear) => void }) {
  if (rounds.length === 0) return <Empty title="ไม่พบรอบที่เคลียร์" hint="ลองเปลี่ยนช่วงวันที่" />
  return (
    <ul className="space-y-4">
      {rounds.map((c) => (
        <li key={c.id} className={c.voided ? 'opacity-60' : ''}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-wood-100 pb-1.5">
            <span className="font-medium">{nickname(c.staffId)}</span>
            <b className={`text-base text-wood-800 ${c.voided ? 'line-through' : ''}`}>฿{baht(c.total)}</b>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink/55">
            {!c.voided && <Check className="size-3.5 text-leaf-600" aria-hidden />}
            {c.voided ? 'ยกเลิกแล้ว · ' : ''}เคลียร์ {thaiDateShort(c.date)} {hhmm(c.at)} น. โดย {c.by} · ถึงวันที่ {thaiDateShort(c.until)}
          </p>
          <ul className="mt-1 divide-y divide-wood-100/70 text-sm">
            {c.days.map((d) => (
              <li key={d.date} className="flex justify-between py-1">
                <span>{thaiDate(d.date)}</span>
                <span className="tabular-nums">{baht(d.amount)}</span>
              </li>
            ))}
          </ul>
          {!c.voided && (
            <div className="mt-1 text-right">
              <Button variant="outline" size="sm" onClick={() => onVoid(c)}>ยกเลิกรอบนี้</Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function Confirm({ title, action, onClose, onConfirm, children }: { title: string; action: string; onClose: () => void; onConfirm: () => void; children: React.ReactNode }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-2 px-5 py-4 text-sm">{children}</div>
      <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
        <Button variant="outline" onClick={onClose}>ปิด</Button>
        <Button onClick={onConfirm}><Check /> {action}</Button>
      </footer>
    </Modal>
  )
}

const Owed = ({ amount }: { amount: number }) =>
  amount > 0 ? (
    <span className="rounded bg-danger px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-white">ค้างจ่าย ฿{baht(amount)}</span>
  ) : amount < 0 ? (
    <span className="rounded bg-wood-100 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-wood-900">จ่ายเกิน ฿{baht(-amount)}</span>
  ) : null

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
