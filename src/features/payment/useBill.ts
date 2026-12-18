import { useState } from 'react'
import { grossTotal, orderTotal, paidAmount, redeemedTotal, toSatang } from '../../lib/format'
import { findVoucher, percentOff, redeem, targets, walletLive, type RedeemPick, type Wallet } from '../../lib/package'
import { payKind } from '../../lib/payment'
import { promoAmount, promoLabel, promoLive } from '../../lib/promotion'
import { useStore } from '../../mock/store'
import type { Order, PayMethod } from '../../types'

export type PayRow = { method: PayMethod; amount: string; channelId?: string }

/** กติกาคิดเงินชุดเดียวของหน้าชำระและหน้าต่างขาย: ส่วนลด ตัดแพ็กเกจ/วอเชอร์ ทิป และยอดแต่ละช่องทาง */
export function useBill(order: Order) {
  const { promotions, customerPackages, vouchers, voucherCampaigns, payChannels, settings } = useStore()
  const base = orderTotal(order)
  const paid = paidAmount(order)
  const date = order.date
  // ซื้อแพ็กเกจ/วอเชอร์ ใช้แพ็กเกจ โค้ด หรือส่วนลดไม่ได้
  const buying = !!(order.packageSale || order.voucherSale)

  const [picks, setPicks] = useState<RedeemPick[]>([])
  // โค้ดวอเชอร์ที่กรอกในบิลนี้
  const [codeIds, setCodeIds] = useState<string[]>([])
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const entered = vouchers.filter((v) => codeIds.includes(v.id))
  const wallets: Wallet[] = [...customerPackages, ...entered]
  const used = redeem(order, wallets, picks)
  const covered = used.reduce((s, r) => s + r.amount, 0)
  // แพ็กเกจของลูกค้าในออเดอร์ที่ยังใช้ได้
  const mine = customerPackages.filter((p) => walletLive(p, date) && targets(p, order).length > 0)

  // ส่วนลด (โปรโมชั่น หรือแพ็กเกจ %): ครั้งเดียวต่อออเดอร์, ไม่ใช้พร้อมตัดแพ็กเกจ, ลดต่ำกว่ายอดที่จ่ายแล้วไม่ได้, ไม่ลดราคาแพ็กเกจที่ขาย
  const [discountId, setDiscountId] = useState('')
  const discounts = order.discount || order.redemptions?.length || used.length || buying ? [] : [
    ...promotions.filter((p) => promoLive(p, date)).map((p) => ({ id: p.id, label: `${p.name} (${promoLabel(p)})`, amount: promoAmount(p, base) })),
    ...mine.filter((p) => p.kind === 'percent').map((p) => ({ id: p.id, label: `แพ็กเกจ ${p.name} (${p.total}% · เหลือ ${p.left} ครั้ง)`, amount: percentOff(p, order) })),
    ...entered.filter((v) => v.kind === 'percent').map((v) => ({ id: v.id, label: `วอเชอร์ ${v.code} (${v.total}%)`, amount: percentOff(v, order) })),
  ].filter((d) => d.amount > 0 && d.amount <= base - paid)
  const chosen = discounts.find((d) => d.id === discountId)
  const discount = chosen?.amount ?? 0
  const remaining = base - discount - paid - covered
  const balances = chosen ? [] : [...mine, ...entered].filter((p) => p.kind !== 'percent')

  const [tip, setTip] = useState('')
  const [rows, setRows] = useState<PayRow[]>([{ method: 'cash', amount: String(remaining / 100) }])
  const [received, setReceived] = useState('')

  const due = remaining + toSatang(tip)
  const amounts = rows.map((r) => toSatang(r.amount))
  const sum = amounts.reduce((s, a) => s + a, 0)
  const cash = rows.filter((r) => r.method === 'cash').reduce((s, r) => s + toSatang(r.amount), 0)
  const change = toSatang(received) - cash
  const subsOf = (m: PayMethod) => payChannels.filter((c) => c.active && c.method === m)
  // ร้านตั้งให้บังคับระบุยี่ห้อบัตร (และมียี่ห้อให้เลือกอยู่)
  const cardMissing = settings.requireCardType && rows.some((r) => r.method === 'card' && subsOf('card').length > 0 && !r.channelId)
  const cashShort = cash > 0 && received !== '' && change < 0
  const kind = cardMissing || cashShort ? null : payKind(amounts, due, toSatang(tip))

  const setRow = (i: number, patch: Partial<PayRow>) => setRows((a) => a.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const addRow = () => setRows((a) => [...a, { method: 'transfer', amount: String((due - sum) / 100) }])
  const removeRow = (i: number) => setRows((a) => a.filter((_, j) => j !== i))
  // จ่ายช่องทางเดียว → ยอดตามส่วนลด/แพ็กเกจ/ทิปให้เลย
  const follow = (newDue: number) => { if (rows.length === 1) setRow(0, { amount: String(newDue / 100) }) }
  const sumOf = (next: RedeemPick[], list: Wallet[]) => redeem(order, list, next).reduce((s, r) => s + r.amount, 0)

  const addCode = () => {
    if (!code.trim()) return
    const v = findVoucher(code, vouchers, voucherCampaigns, order, date)
    if (typeof v === 'string') return setCodeError(v)
    if (codeIds.includes(v.id)) return setCodeError('ใส่โค้ดนี้แล้ว')
    if (v.kind === 'percent') {
      const amount = percentOff(v, order)
      if (order.discount || order.redemptions?.length || used.length || amount <= 0 || amount > base - paid) return setCodeError('โค้ดส่วนลดใช้พร้อมส่วนลดอื่นหรือการตัดแพ็กเกจ/วอเชอร์ไม่ได้')
      setDiscountId(v.id)
      follow(base - amount - paid + toSatang(tip))
    } else {
      // ยื่นโค้ดมาคือจะใช้จ่ายบิลนี้ → ตัดรายการที่ใช้ได้ให้เลย (แตะออกได้)
      const list = [...wallets, v]
      const next = redeem(order, list, [...picks, ...targets(v, order).map((t) => ({ walletId: v.id, itemId: t.id }))]).map((r) => ({ walletId: (r.packageId ?? r.voucherId)!, itemId: r.itemId }))
      setPicks(next)
      setDiscountId('')
      follow(base - paid - sumOf(next, list) + toSatang(tip))
    }
    setCodeIds((a) => [...a, v.id])
    setCode('')
    setCodeError('')
  }
  const removeCode = (id: string) => {
    const next = picks.filter((x) => x.walletId !== id)
    const percent = discountId === id
    setCodeIds((a) => a.filter((x) => x !== id))
    setPicks(next)
    if (percent) setDiscountId('')
    follow(base - (percent ? 0 : discount) - paid - sumOf(next, wallets) + toSatang(tip))
  }

  /** ตัด/ไม่ตัดรายการด้วยกระเป๋านี้ */
  const pickItems = (walletId: string, itemIds: string[]) => {
    const next = [...picks.filter((x) => x.walletId !== walletId), ...itemIds.map((itemId) => ({ walletId, itemId }))]
    setPicks(next)
    follow(base - paid - sumOf(next, wallets) + toSatang(tip))
  }
  // กดเพิ่มไม่ได้: สิทธิ์ไม่พอ ยอดครบแล้ว หรือรายการนี้ใช้กระเป๋าอื่นอยู่
  const canPick = (walletId: string, itemId: string) => redeem(order, wallets, [...picks, { walletId, itemId }]).length > used.length
  const pickDiscount = (id: string) => {
    setDiscountId(id)
    follow(base - (discounts.find((x) => x.id === id)?.amount ?? 0) - paid + toSatang(tip))
  }
  const changeTip = (text: string) => {
    setTip(text)
    follow(remaining + toSatang(text))
  }

  return {
    order, buying, gross: grossTotal(order), moneyPaid: paid - redeemedTotal(order), used, covered, balances, pickItems, canPick,
    discounts, discountId, discount, pickDiscount,
    code, codeError, entered, addCode, removeCode, changeCode: (text: string) => { setCode(text); setCodeError('') },
    tip, tipAmount: toSatang(tip), changeTip,
    rows, setRow, addRow, removeRow, subsOf, received, setReceived, cash, change, sum, due, cardMissing, kind,
    payments: () => rows.map((r) => ({ method: r.method, channelId: r.channelId, amount: toSatang(r.amount) })),
    use: () => ({ discountId: chosen?.id, picks: used.map((r) => ({ walletId: (r.packageId ?? r.voucherId)!, itemId: r.itemId })) }),
  }
}

export type Bill = ReturnType<typeof useBill>
