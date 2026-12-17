import { Copy, Printer, Search } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { addDays, parseISO, thaiDate, todayISO } from '@/lib/format'
import { itemName, rateOf, wageDays } from '@/lib/wage'
import { useStore } from '../../mock/store'
import { DateNav } from '../board/DateNav'
import { RangePicker } from '../history/RangePicker'

type Lang = 'th' | 'en'
const L = {
  th: { title: 'รายการค่ามือหมอ', date: 'ค่ามือวันที่', hours: 'ชั่วโมงทำงาน', h: 'ชม.', m: 'นาที', svc: 'จำนวนบริการ', times: 'ครั้ง', req: 'รีเควส', guarantee: 'ประกันมือต่อวัน', commission: 'ค่ามือรวม', topup: 'ส่วนต่างประกันมือ', reqFee: 'ค่ารีเควส', net: 'ค่ามือรวมสุทธิ', qty: 'จำนวน', item: 'รายการ', total: 'ค่ามือรวม', no: 'ลำดับ', amount: 'ค่ามือ', sign: 'ผู้รับเงิน' },
  en: { title: 'Therapist Commission Report', date: 'Commission date', hours: 'Working hours', h: 'hr', m: 'min', svc: 'Services', times: 'times', req: 'request', guarantee: 'Daily guarantee', commission: 'Commission', topup: 'Guarantee top-up', reqFee: 'Request fee', net: 'Net commission', qty: 'Qty', item: 'Item', total: 'Total', no: 'No.', amount: 'Amount', sign: 'Receiver' },
}
const money = (s: number) => (s / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dateLabel = (iso: string, lang: Lang) => (lang === 'th' ? thaiDate(iso) : parseISO(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))

interface Slip {
  name: string
  hours: number
  count: number
  requests: number
  commission: number
  topup: number
  requestFee: number
  total: number
  rows: { qty: number | string; name: string; amount: number }[]
}

const slipText = (s: Slip, when: string, l: (typeof L)[Lang], full: boolean) =>
  [
    `${l.title} : ${s.name}`,
    `${l.date} : ${when}`,
    `${l.hours} : ${Math.floor(s.hours / 60)} ${l.h} ${s.hours % 60} ${l.m}`,
    `${l.svc} : ${s.count} ${l.times}${s.requests ? `, ${l.req} ${s.requests}` : ''}`,
    `${l.commission} : ${money(s.commission)}`,
    `${l.topup} : ${money(s.topup)}`,
    `${l.reqFee} : ${money(s.requestFee)}`,
    `${l.net} : ${money(s.total)}`,
    '------------------------',
    ...s.rows.map((r) => (full ? `${r.qty}. ${r.name} = ${money(r.amount)}` : `${r.qty} x ${r.name} = ${money(r.amount)}`)),
  ].join('\n')

function SlipView({ s, when, l, full }: { s: Slip; when: string; l: (typeof L)[Lang]; full: boolean }) {
  const row = (label: string, value: string, bold?: boolean) => (
    <div className={`flex justify-between ${bold ? 'text-base font-bold' : ''}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
  return (
    <article className="break-inside-avoid rounded-lg bg-white p-4 text-sm text-black print:rounded-none print:p-0 print:text-xs">
      <h3 className="mb-2 text-center text-base font-bold">{l.title} : {s.name}</h3>
      <div className="space-y-1 border-y border-dashed border-black/40 py-2">
        {row(l.date, when)}
        {row(l.hours, `${Math.floor(s.hours / 60)} ${l.h} ${s.hours % 60} ${l.m}`)}
        {row(l.svc, `${s.count} ${l.times}${s.requests ? `, ${l.req} ${s.requests}` : ''}`)}
        {row(l.commission, money(s.commission))}
        {row(l.topup, money(s.topup))}
        {row(l.reqFee, money(s.requestFee))}
        {row(l.net, money(s.total), true)}
      </div>
      <table className="mt-2 w-full text-left">
        <thead>
          <tr className="border-b border-black/40">
            <th className="w-14 font-medium">{full ? l.no : l.qty}</th>
            <th className="font-medium">{l.item}</th>
            <th className="text-right font-medium">{full ? l.amount : l.total}</th>
          </tr>
        </thead>
        <tbody>
          {s.rows.map((r, i) => (
            <tr key={i}>
              <td>{r.qty}</td>
              <td>{r.name}</td>
              <td className="text-right tabular-nums">{money(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-center font-medium">{l.sign}</p>
      <div className="h-10" />
    </article>
  )
}

export function PrintModal({ onClose }: { onClose: () => void }) {
  const { orders, staff, staffTypes, commissionRules, services } = useStore()
  const today = todayISO()
  const [mode, setMode] = useState<'day' | 'range'>('day')
  const [day, setDay] = useState(today)
  const [range, setRange] = useState({ from: addDays(today, -6), to: today })
  const [format, setFormat] = useState<'short' | 'full'>('short')
  const [lang, setLang] = useState<Lang>('th')
  const [q, setQ] = useState('')
  const [off, setOff] = useState<Set<string>>(new Set())

  const l = L[lang]
  const full = format === 'full'
  const [from, to] = mode === 'day' ? [day, day] : [range.from, range.to]
  const when = from === to ? dateLabel(from, lang) : `${dateLabel(from, lang)} – ${dateLabel(to, lang)}`

  const slips = staff
    .map((s) => {
      const days = wageDays(orders, s, services, staffTypes, commissionRules).filter((d) => d.date >= from && d.date <= to).sort((a, b) => a.date.localeCompare(b.date))
      const items = days.flatMap((d) => d.items.map((i) => ({ i, date: d.date })))
      const commission = days.reduce((sum, d) => sum + d.commission, 0)
      const topup = days.reduce((sum, d) => sum + d.topup, 0)
      const requestFee = days.reduce((sum, d) => sum + d.requestFee, 0)
      const label = (it: (typeof items)[number]) => (from === to ? itemName(it.i, services, lang) : `${it.date.slice(5).split('-').reverse().join('/')} ${itemName(it.i, services, lang)}`)
      const rows = full
        ? items.map((it, n) => ({ qty: n + 1, name: label(it), amount: rateOf(it.i, services, { rules: commissionRules, staff }) }))
        : [...items.reduce((m, it) => {
            const k = itemName(it.i, services, lang)
            const prev = m.get(k) ?? { qty: 0, name: k, amount: 0 }
            return m.set(k, { ...prev, qty: prev.qty + 1, amount: prev.amount + rateOf(it.i, services, { rules: commissionRules, staff }) })
          }, new Map<string, { qty: number; name: string; amount: number }>()).values()]
      const slip: Slip = {
        name: s.nickname,
        hours: items.reduce((sum, it) => sum + it.i.duration, 0),
        count: items.length,
        requests: items.filter((it) => it.i.isRequest).length,
        commission,
        topup,
        requestFee,
        total: commission + topup + requestFee,
        rows,
      }
      return { id: s.id, slip, has: days.length > 0 }
    })
    .filter((x) => x.has)
  const listed = slips.filter((x) => x.slip.name.toLowerCase().includes(q.trim().toLowerCase()))
  const chosen = slips.filter((x) => !off.has(x.id))
  const toggle = (id: string) => setOff((o) => { const n = new Set(o); if (!n.delete(id)) n.add(id); return n })
  const allOn = listed.every((x) => !off.has(x.id))
  const setAll = (on: boolean) => setOff((o) => { const n = new Set(o); listed.forEach((x) => (on ? n.delete(x.id) : n.add(x.id))); return n })

  const copy = async () => {
    await navigator.clipboard.writeText(chosen.map((x) => slipText(x.slip, when, l, full)).join('\n\n========================\n\n'))
    toast.success(`คัดลอกใบค่ามือ ${chosen.length} ใบแล้ว`)
  }

  const opt = 'px-4 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900'
  return (
    <Modal title="พิมพ์รายการค่ามือหมอ" onClose={onClose} wide>
      <div className="grid sm:grid-cols-[19rem_1fr]">
        <div className="max-h-[68dvh] space-y-4 overflow-x-hidden overflow-y-auto border-wood-100 p-5 sm:border-r">
          <div>
            <p className="mb-1.5 text-sm font-medium">วันที่พิมพ์ค่ามือ</p>
            <ToggleGroup type="single" variant="outline" spacing={0} value={mode} onValueChange={(v) => v && setMode(v as typeof mode)} aria-label="ช่วงที่พิมพ์">
              <ToggleGroupItem value="day" className={opt}>รายวัน</ToggleGroupItem>
              <ToggleGroupItem value="range" className={opt}>ช่วงเวลา</ToggleGroupItem>
            </ToggleGroup>
            <div className="mt-2">
              {mode === 'day' ? (
                <DateNav date={day} onChange={setDay} />
              ) : (
                // จำกัดช่วงไม่เกิน 31 วัน
                <RangePicker from={range.from} to={range.to} onChange={(f, t) => setRange({ from: f, to: t > addDays(f, 30) ? addDays(f, 30) : t })} />
              )}
              {mode === 'range' && <p className="mt-1 text-xs text-ink/55">เลือกได้สูงสุด 1 เดือน</p>}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">รูปแบบ</p>
            <ToggleGroup type="single" variant="outline" spacing={0} value={format} onValueChange={(v) => v && setFormat(v as typeof format)} aria-label="รูปแบบใบค่ามือ">
              <ToggleGroupItem value="short" className={opt}>แบบย่อ</ToggleGroupItem>
              <ToggleGroupItem value="full" className={opt}>แบบเต็ม</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">ภาษา</p>
            <ToggleGroup type="single" variant="outline" spacing={0} value={lang} onValueChange={(v) => v && setLang(v as Lang)} aria-label="ภาษาใบค่ามือ">
              <ToggleGroupItem value="th" className={opt}>ไทย</ToggleGroupItem>
              <ToggleGroupItem value="en" className={opt}>อังกฤษ</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">หมอนวดที่เลือก</p>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
              <Input className="pl-9" placeholder="ค้นหาหมอนวด" aria-label="ค้นหาหมอนวด" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {slips.length === 0 ? (
              <p className="py-4 text-center text-sm text-ink/55">ไม่มีค่ามือในช่วงนี้</p>
            ) : (
              <ul className="text-sm">
                <li className="flex items-center gap-2 border-b border-wood-100 pb-1.5">
                  <input type="checkbox" className="size-4 accent-wood-600" checked={allOn} onChange={(e) => setAll(e.target.checked)} aria-label="เลือกทั้งหมด" />
                  <span className="flex-1 text-ink/60">หมอนวด</span>
                  <span className="text-right text-xs text-ink/60">ค่ามือรวม ({money(chosen.reduce((s, x) => s + x.slip.total, 0))})</span>
                </li>
                {listed.map((x) => (
                  <li key={x.id}>
                    <label className="flex min-h-10 items-center gap-2">
                      <input type="checkbox" className="size-4 accent-wood-600" checked={!off.has(x.id)} onChange={() => toggle(x.id)} />
                      <span className="flex-1 font-medium">{x.slip.name}</span>
                      <span className="tabular-nums">{money(x.slip.total)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="max-h-[68dvh] space-y-3 overflow-auto bg-wood-50 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">ตัวอย่างใบพิมพ์ค่ามือ</h3>
            <Button variant="outline" disabled={!chosen.length} onClick={copy}><Copy /> คัดลอกเป็นข้อความ</Button>
          </div>
          {chosen.length === 0 ? <p className="py-10 text-center text-sm text-ink/55">เลือกหมอนวดทางซ้ายเพื่อดูตัวอย่าง</p> : chosen.map((x) => <SlipView key={x.id} s={x.slip} when={when} l={l} full={full} />)}
        </div>
      </div>
      <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
        <Button variant="outline" onClick={onClose}>ปิด</Button>
        <Button disabled={!chosen.length} onClick={() => window.print()}><Printer /> พิมพ์ทั้งหมด</Button>
      </footer>
      {/* เห็นเฉพาะตอนพิมพ์ (index.css ซ่อนส่วนอื่นของหน้า) */}
      {createPortal(
        <div id="print-root" className="hidden print:block">
          {chosen.map((x) => <SlipView key={x.id} s={x.slip} when={when} l={l} full={full} />)}
        </div>,
        document.body,
      )}
    </Modal>
  )
}
