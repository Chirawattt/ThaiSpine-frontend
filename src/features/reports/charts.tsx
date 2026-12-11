import type { ReactNode } from 'react'

/** แกนมี 4 ช่วงเท่ากัน: ขั้นละ 1/2/(2.5)/5/10 × 10ⁿ ที่ 4 ขั้นครอบค่าสูงสุด — ขั้นต่ำกว่า 25 ไม่ใช้ทศนิยม ค่านับคนจึงไม่เป็น 12.5 */
function niceMax(v: number) {
  const base = Math.max(v, 1) / 4
  const p = 10 ** Math.floor(Math.log10(base))
  const step = [1, 2, 2.5, 3, 4, 5, 10].map((m) => m * p).find((s) => s >= base && (s >= 25 || Number.isInteger(s))) ?? 10 * p
  return step * 4
}

const compact = (v: number) => (v >= 10000 ? `${+(v / 1000).toFixed(1)}K` : v.toLocaleString('th-TH'))

export interface Datum {
  label: string
  value: number
  /** ข้อความตอนชี้ (ค่าเต็ม) */
  title: string
}

/** กราฟแท่งแนวตั้งสีเดียว: เส้นกริดบาง ตัวเลขที่แท่งสูงสุดเท่านั้น ค่าอื่นดูได้จากการชี้ */
export function ColumnChart({ data, ticks = (v) => compact(v), summary }: { data: Datum[]; ticks?: (v: number) => string; summary: string }) {
  const top = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const max = Math.max(0, ...data.map((d) => d.value))
  // แท่งไม่เกิน 14 → ใส่ตัวเลขทุกแท่ง · แท่งสูงสุด (รวมที่เท่ากัน) ใช้สีเข้มและตัวหนา
  const labelAll = data.length <= 14
  const isPeak = (d: Datum) => max > 0 && d.value === max
  const every = Math.ceil(data.length / 14)
  const cols = { gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }
  return (
    <div role="img" aria-label={`${summary}: ${data.map((d) => d.title).join(' · ')}`} className="flex gap-2 pt-3">
      <div className="relative h-44 w-11 shrink-0 text-xs text-ink/70" aria-hidden>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <span key={f} className="absolute right-0 translate-y-1/2 tabular-nums" style={{ bottom: `${f * 100}%` }}>{ticks(top * f)}</span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-44">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <div key={f} className="absolute inset-x-0 border-t border-wood-100" style={{ bottom: `${f * 100}%` }} />
          ))}
          <div className="absolute inset-0 grid items-end" style={cols}>
            {data.map((d, i) => (
              <div key={i} title={d.title} className="group flex h-full flex-col items-center justify-end">
                <div className={`relative w-full max-w-6 rounded-t transition-colors group-hover:bg-wood-800 ${isPeak(d) ? 'bg-wood-800' : 'bg-data'}`} style={{ height: `${(d.value / top) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}>
                  {d.value > 0 && (labelAll || isPeak(d)) && <span className={`absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 text-xs whitespace-nowrap tabular-nums ${isPeak(d) ? 'font-semibold' : 'text-ink/70'}`}>{ticks(d.value)}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 grid text-center text-xs text-ink/70" style={cols} aria-hidden>
          {data.map((d, i) => (
            <span key={i} className="truncate">{i % every === 0 ? d.label : ''}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

export interface BarRow {
  label: ReactNode
  value: number
  /** เลขท้ายแท่ง (ตัวเดียว) */
  text: string
  /** ข้อความตอนชี้ */
  title?: string
  /** แถวที่ไม่นับเป็นอันดับ 1 (เช่น "ไม่ระบุ") — แท่งจางและไม่ถูกเน้น */
  muted?: boolean
}

/** รายการแท่งแนวนอน: ชื่อ | แท่ง | เลข — ความยาวเทียบกับค่าสูงสุดของรายการ */
export function BarList({ rows, empty = 'ไม่มีข้อมูลในช่วงนี้' }: { rows: BarRow[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const best = Math.max(0, ...rows.filter((r) => !r.muted).map((r) => r.value))
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-ink/70">{empty}</p>
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => (
        <li key={i} title={r.title} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate">{r.label}</span>
          <span className="h-3 rounded-r bg-wood-50">
            <span className={`block h-full rounded-r ${r.muted ? 'bg-data/50' : r.value === best && best > 0 ? 'bg-wood-800' : 'bg-data'}`} style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value > 0 ? 2 : 0 }} />
          </span>
          <span className="min-w-12 text-right tabular-nums">{r.text}</span>
        </li>
      ))}
    </ul>
  )
}
