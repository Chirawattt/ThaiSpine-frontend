import { useState, type ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { baht, toSatang } from '@/lib/format'
import { rateKey } from '@/lib/wage'
import { useStore } from '@/mock/store'
import type { CommissionMode } from '@/types'
import { Choice, SettingsShell } from '../SettingsShell'
import { useDraft } from '../useDraft'

interface Draft {
  mode: CommissionMode
  /** `บริการ|นาที` → ค่ามือตั้งต้นของบริการ (ข้อความในช่อง) */
  base: Record<string, string>
  /** rateKey → ค่ามือของประเภท/หมอ; ช่องว่าง = ใช้ค่าตั้งต้น */
  rates: Record<string, string>
}

const text = (satang: number) => String(satang / 100)
const normalize = (d: Draft): Draft => ({
  mode: d.mode,
  base: Object.fromEntries(Object.entries(d.base).map(([k, t]) => [k, text(toSatang(t))])),
  rates: Object.fromEntries(Object.entries(d.rates).filter(([, t]) => t.trim()).map(([k, t]) => [k, text(toSatang(t))])),
})
const hints: Record<CommissionMode, string> = {
  all: 'ทุกคนได้ค่ามือเท่ากันตามบริการ — เป็นค่าเดียวกับช่อง “ค่ามือ” ในหน้าตั้งค่า › บริการ',
  type: 'ตั้งค่ามือแยกตามประเภทหมอนวด ช่องว่าง = ใช้ค่าตั้งต้นของบริการ',
  staff: 'ตั้งค่ามือรายคน ช่องว่าง = ใช้ค่าตั้งต้นของบริการ (หมอที่พักงานไม่แสดง แต่ค่าที่ตั้งไว้ยังอยู่)',
}

/** แท็บ "ค่ามือหมอนวด": ค่ามือต่อบริการ × ช่วงเวลา แบบเท่ากันทุกคน / ตามประเภท / รายคน */
export function CommissionTab({ lead }: { lead: ReactNode }) {
  const { services, serviceGroups, staff, staffTypes, commissionRules, saveCommission } = useStore()
  const saved: Draft = {
    mode: commissionRules.mode,
    base: Object.fromEntries(services.flatMap((s) => s.variants.map((v) => [`${s.id}|${v.duration}`, text(v.commission)]))),
    rates: Object.fromEntries(Object.entries(commissionRules.rates).map(([k, v]) => [k, text(v)])),
  }
  const d = useDraft(saved, (v) => saveCommission({ mode: v.mode, rates: Object.fromEntries(Object.entries(v.rates).filter(([, t]) => t.trim()).map(([k, t]) => [k, toSatang(t)])) }, Object.fromEntries(Object.entries(v.base).map(([k, t]) => [k, toSatang(t)]))))
  const [tried, setTried] = useState(false)
  const { mode, base, rates } = d.draft

  const targets = mode === 'type' ? staffTypes.map((t) => ({ id: t.id, name: t.name })) : mode === 'staff' ? staff.filter((s) => s.active).map((s) => ({ id: s.id, name: s.nickname })) : []
  const rows = serviceGroups.flatMap((g) => services.filter((s) => s.groupId === g.id && s.active).map((s) => ({ group: g.name, s })))

  const bad = (t: string | undefined, price: number) => !!t?.trim() && (!/^\d+(\.\d{1,2})?$/.test(t.trim()) || toSatang(t) > price)
  const priceOfKey = (k: string) => {
    const [id, dur] = k.split('|')
    return services.find((s) => s.id === id)?.variants.find((v) => v.duration === Number(dur))?.price ?? Infinity
  }
  // ตรวจทุกค่าที่เก็บไว้ ไม่ใช่แค่โหมดที่เห็น — ไม่งั้นค่าเสียในโหมดที่ซ่อนจะถูกบันทึกเป็น 0
  const invalid = Object.entries(base).some(([k, t]) => bad(t, priceOfKey(k))) || Object.entries(rates).some(([k, t]) => bad(t, priceOfKey(k)))

  const cell = (id: string, label: string, value: string, price: number, set: (t: string) => void, placeholder = '0') => (
    <Input
      aria-label={label}
      inputMode="decimal"
      className="ml-auto h-8 w-24 text-right tabular-nums"
      placeholder={placeholder}
      value={value}
      aria-invalid={tried && bad(value, price)}
      onChange={(e) => set(e.target.value)}
      id={id}
    />
  )

  return (
    <SettingsShell
      dirty={d.dirty}
      canSave
      onSave={() => {
        if (invalid) return setTried(true)
        d.save()
        // เขียนฉบับร่างให้เป็นรูปเดียวกับที่เก็บ (ตัดช่องว่าง/ปรับเลข) ไม่งั้นแถบยังค้างว่า "มีการแก้ไข"
        d.setDraft(normalize(d.draft))
      }}
      onReset={() => { d.reset(); setTried(false) }}
      lead={
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          {lead}
          <div className="ml-auto">
            <Choice label="ค่ามือคิดแบบ" value={mode} onChange={(m) => d.setDraft((x) => ({ ...x, mode: m }))} options={[{ value: 'all', label: 'เท่ากันทุกคน' }, { value: 'type', label: 'ตามประเภท' }, { value: 'staff', label: 'รายคน' }]} />
          </div>
        </div>
      }
    >
      <p className="mb-1 text-sm text-ink/70">{hints[mode]}</p>
      <p className="mb-4 text-sm text-ink/70">ค่ามือที่แก้มีผลกับทุกวันที่ยังไม่ได้เคลียร์ (หน้าค่ามือ) และรายงาน หน่วยบาทต่อรอบ ห้ามเกินราคาบริการ</p>
      {tried && invalid && <p role="alert" className="mb-3 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">มีช่องที่ใส่ไม่ถูก (ต้องเป็นตัวเลข ไม่เกินราคาบริการ) — ช่องที่ขอบแดงต้องแก้ก่อนบันทึก</p>}
      <div className="overflow-x-auto rounded-xl border border-wood-100 bg-white">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="border-b border-wood-100 text-left text-ink/70">
              <th className="sticky left-0 bg-white px-4 py-2 font-normal">บริการ</th>
              <th className="px-3 py-2 text-right font-normal">ราคา</th>
              <th className="px-3 py-2 text-right font-normal">{mode === 'all' ? 'ค่ามือ' : 'ค่าตั้งต้น'}</th>
              {targets.map((t) => <th key={t.id} className="px-3 py-2 text-right font-medium text-ink">{t.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ group, s }, n) => (
              <ServiceRows key={s.id} first={n === 0 || rows[n - 1].group !== group} group={group} cols={3 + targets.length}>
                {s.variants.map((v) => {
                  const bk = `${s.id}|${v.duration}`
                  return (
                    <tr key={bk} className="border-b border-wood-100 last:border-0">
                      <td className="sticky left-0 bg-white px-4 py-1.5">{s.name} {v.duration} นาที</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-ink/70">{baht(v.price)}</td>
                      <td className="px-3 py-1.5 text-right">
                        {mode === 'all' ? cell(`cm-${bk}`, `${s.name} ${v.duration} นาที ค่ามือ`, base[bk] ?? '', v.price, (t) => d.setDraft((x) => ({ ...x, base: { ...x.base, [bk]: t } }))) : <span className="tabular-nums text-ink/70">{baht(toSatang(base[bk] ?? ''))}</span>}
                      </td>
                      {targets.map((t) => {
                        const k = rateKey(s.id, v.duration, t.id)
                        return <td key={t.id} className="px-3 py-1.5 text-right">{cell(`cm-${k}`, `${s.name} ${v.duration} นาที ค่ามือ ${t.name}`, rates[k] ?? '', v.price, (x) => d.setDraft((p) => ({ ...p, rates: { ...p.rates, [k]: x } })), baht(toSatang(base[bk] ?? '')))}</td>
                      })}
                    </tr>
                  )
                })}
              </ServiceRows>
            ))}
          </tbody>
        </table>
      </div>
    </SettingsShell>
  )
}

/** หัวกลุ่มบริการ (ขึ้นเมื่อเริ่มกลุ่มใหม่) แล้วตามด้วยแถวช่วงเวลา */
function ServiceRows({ first, group, cols, children }: { first: boolean; group: string; cols: number; children: ReactNode }) {
  return (
    <>
      {first && (
        <tr className="bg-wood-50">
          <th colSpan={cols} className="sticky left-0 px-4 py-1.5 text-left font-semibold">{group}</th>
        </tr>
      )}
      {children}
    </>
  )
}
