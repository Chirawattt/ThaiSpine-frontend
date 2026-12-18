import { labels, money, type Model } from '@/lib/receipt'
import type { ReceiptSettings } from '@/types'

/** ใบเสร็จ 80 มม. — ใช้ทั้งตัวอย่างในหน้าตั้งค่าและตอนพิมพ์จริง (พิมพ์: #print-root ใน index.css) */
export function Receipt({ m, s, posId }: { m: Model; s: ReceiptSettings; posId: string }) {
  const l = labels[m.lang]
  const th = m.lang === 'th'
  const name = th ? s.nameTh : s.nameEn || s.nameTh
  const address = th ? s.addressTh : s.addressEn || s.addressTh
  const row = (label: string, value: string, strong?: boolean) => (
    <div key={label} className={`flex justify-between gap-3 ${strong ? 'text-base font-bold' : ''}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
  const lines = (g: Model['groups'][number]) =>
    g.lines.map((x, i) => (
      <tr key={i} className="align-top">
        <td className="w-12">{x.qty}</td>
        <td>{x.name}</td>
        <td className="text-right tabular-nums">{money(x.amount)}</td>
      </tr>
    ))

  return (
    <article className="w-full space-y-2 bg-white p-4 text-[13px] leading-snug text-black print:p-0 print:text-xs">
      <header className="space-y-0.5 text-center">
        {s.logo && <img src={s.logo} alt="" className="mx-auto mb-1 max-h-20 max-w-[60%] object-contain" />}
        <div className="font-semibold">{name}</div>
        {address && <div>{address}</div>}
        {s.phone && <div>{l.tel}: {s.phone}</div>}
        {s.taxId && <div>{l.taxId}: {s.taxId}</div>}
        <div className="pt-1 text-base font-bold">{s.kind === 'taxInvoice' ? l.taxInvoice : l.receipt}</div>
      </header>

      <div className="space-y-0.5 border-t border-black pt-2">
        {row(l.no, m.no)}
        {row(l.date, m.when)}
        {s.showPosId && row(l.pos, posId)}
        {m.customers && row(l.customer, m.customers)}
      </div>

      <table className="w-full border-t border-black text-left">
        <thead>
          <tr className="text-xs">
            <th className="w-12 py-1 font-medium">{l.qty}</th>
            <th className="font-medium">{l.item}</th>
            <th className="text-right font-medium">{l.amount}</th>
          </tr>
        </thead>
        {m.groups.map((g, gi) => (
          <tbody key={gi} className="border-t border-dashed border-black/60">
            {g.title && <tr><td colSpan={3} className="pt-1 font-semibold">{g.title}</td></tr>}
            {lines(g)}
          </tbody>
        ))}
      </table>

      <div className="space-y-0.5 border-t border-dashed border-black/60 pt-2">
        <div>{l.count(m.count)}</div>
        {m.discount && (
          <>
            {row(l.before, money(m.gross))}
            {row(`${l.discount} ${m.discount.name}`, `- ${money(m.discount.amount)}`)}
            {row(l.after, money(m.total))}
          </>
        )}
        {m.redeemed.map((r) => row(`${l.redeemed} ${r.name}`, `- ${money(r.amount)}`))}
        {m.tip > 0 && row(l.tip, money(m.tip))}
        {row(l.due, money(m.due), true)}
      </div>

      {m.pays.length > 0 && <div className="space-y-0.5 border-t border-dashed border-black/60 pt-2">{m.pays.map((p) => row(p.label, money(p.amount)))}</div>}

      {m.wallets.map((w) => (
        <div key={w.title} className="space-y-0.5 border-t border-black pt-2">
          <div className="font-semibold">{w.title}</div>
          {w.rows.map((r) => row(r.name, r.left))}
        </div>
      ))}

      {m.codes.length > 0 && (
        <div className="space-y-0.5 border-t border-black pt-2 text-center">
          <div className="font-semibold">{l.codes}</div>
          {m.codes.map((c) => <div key={c} className="text-base font-bold tracking-wider">{c}</div>)}
        </div>
      )}

      {m.note && <div className="border-t border-dashed border-black/60 pt-2">{l.note}: {m.note}</div>}
      {s.showSignature && (
        <div className="pt-8 text-center">
          <div className="mx-auto w-3/4 border-t border-black pt-1">{l.sign}</div>
        </div>
      )}
    </article>
  )
}
