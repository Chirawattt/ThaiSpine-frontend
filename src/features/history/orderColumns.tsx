import { CircleCheck, HandCoins, RotateCcw } from 'lucide-react'
import { baht, hhmm, netByMethod, orderItems, orderTotal, paymentStatus, thaiDateShort } from '@/lib/format'
import { methodLabel, paymentLabel, statusDot, statusLabel } from '@/lib/labels'
import type { Column } from '@/lib/table'
import type { Channel, Order, Service, Staff } from '@/types'

const uniq = (xs: string[]) => [...new Set(xs)]

export function toRow(o: Order, staff: Staff[], services: Service[], channels: Channel[]) {
  const items = orderItems(o)
  // ออเดอร์ขายสินค้าไม่มีคิว → ใช้เวลารับเงิน
  const start = items.length ? Math.min(...items.map((i) => i.start)) : (o.payments[0]?.at ?? o.soldAt ?? 0)
  return {
    o,
    start,
    when: `${thaiDateShort(o.date)} ${hhmm(start)}`,
    names: o.packageSale?.customerName ?? o.buyer?.name ?? o.guests.map((g) => g.name).join(', '),
    phone: o.phone ?? '',
    services: [...uniq(items.map((i) => services.find((s) => s.id === i.serviceId)!.name)), ...uniq(items.flatMap((i) => (i.addons ?? []).map((a) => `+${a.name}`))), ...(o.products ?? []).map((l) => `${l.name} ×${l.qty}`), ...(o.packageSale ? [`แพ็กเกจ ${o.packageSale.name}`] : []), ...(o.voucherSale ? [`วอเชอร์ ${o.voucherSale.name}`] : [])].join(', '),
    therapists: uniq(items.map((i) => staff.find((s) => s.id === i.staffId)?.nickname ?? 'ยังไม่ระบุ')).join(', '),
    channel: items.length ? (channels.find((c) => c.id === o.channelId)?.name ?? o.channelId) + (o.agencyRef ? ` ${o.agencyRef}` : '') : '',
    methods: uniq([
      ...(o.redemptions?.some((r) => r.packageId) || o.discount?.packageId ? ['แพ็กเกจ'] : []),
      ...(o.redemptions?.some((r) => r.voucherId) || o.discount?.voucherId ? ['วอเชอร์'] : []),
      ...[...netByMethod(o).keys()].map((m) => methodLabel[m]),
    ]).join(', '),
    total: orderTotal(o),
    pay: paymentStatus(o),
  }
}
export type OrderRow = ReturnType<typeof toRow>

const statusOrder = Object.keys(statusLabel)
const payOrder = Object.keys(paymentLabel)
export const live = (r: OrderRow) => r.o.status !== 'cancelled' && r.o.status !== 'no_show'
/** สีแถบหน้าแถว = สถานะบริการ (ชุดสีเดียวกับจุดในคอลัมน์สถานะ; จองแล้วทึบเพราะแถบแคบ) */
export const statusMark = (r: OrderRow) => (!live(r) ? 'bg-zinc-300' : r.o.status === 'booked' ? 'bg-zinc-500' : statusDot[r.o.status]!)

// คอลัมน์กำหนดที่เดียว ใช้ทั้งหัวตาราง การเรียง และไฟล์ Excel
export const orderColumns: Column<OrderRow>[] = [
  { key: 'orderNo', label: 'รหัสออเดอร์', fixed: true, sort: (r) => r.o.orderNo, csv: (r) => r.o.orderNo,
    // ปุ่มให้กดด้วยคีย์บอร์ดได้; คลิกทั้งแถวก็เปิดเหมือนกัน
    cell: (r) => <button className="font-medium hover:underline">{r.o.orderNo}</button> },
  { key: 'when', label: 'วัน-เวลา', className: 'whitespace-nowrap', sort: (r) => `${r.o.date} ${String(r.start).padStart(4, '0')}`, csv: (r) => r.when, cell: (r) => r.when },
  { key: 'names', label: 'ลูกค้า', className: 'max-w-44 truncate', sort: (r) => r.names, csv: (r) => r.names, cell: (r) => <span title={r.names}>{r.names}</span> },
  { key: 'phone', label: 'เบอร์โทร', sort: (r) => r.phone, csv: (r) => r.phone, cell: (r) => r.phone || '—' },
  { key: 'services', label: 'บริการ', className: 'max-w-48 truncate', sort: (r) => r.services, csv: (r) => r.services, cell: (r) => <span title={r.services}>{r.services}</span> },
  { key: 'therapists', label: 'หมอนวด', className: 'max-w-36 truncate', sort: (r) => r.therapists, csv: (r) => r.therapists, cell: (r) => <span title={r.therapists}>{r.therapists || '—'}</span> },
  { key: 'channel', label: 'ช่องทางจอง', sort: (r) => r.channel, csv: (r) => r.channel, cell: (r) => r.channel || '—' },
  { key: 'methods', label: 'ช่องทางชำระ', sort: (r) => r.methods, csv: (r) => r.methods, cell: (r) => r.methods || '—' },
  { key: 'total', label: 'ยอด', csvLabel: 'ยอด (บาท)', right: true, className: 'font-medium', sort: (r) => r.total, csv: (r) => r.total / 100, cell: (r) => `฿${baht(r.total)}` },
  { key: 'status', label: 'สถานะ', sort: (r) => statusOrder.indexOf(r.o.status), csv: (r) => statusLabel[r.o.status],
    cell: (r) => (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span className={`size-2 rounded-full ${statusDot[r.o.status] ?? 'bg-zinc-400'}`} aria-hidden />
        {statusLabel[r.o.status]}
      </span>
    ) },
  { key: 'pay', label: 'การชำระ', sort: (r) => payOrder.indexOf(r.pay), csv: (r) => paymentLabel[r.pay],
    cell: (r) => {
      // ยกเลิก/ไม่มา ไม่ต้องตามเก็บเงิน → ไม่ลงสี
      const Icon = r.pay === 'paid' ? CircleCheck : r.pay === 'refunded' ? RotateCcw : HandCoins
      const tone = !live(r) || r.pay === 'refunded' ? '' : r.pay === 'paid' ? 'text-leaf-600' : 'font-semibold text-honey-600'
      return (
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${tone}`}>
          <Icon className="size-4" aria-hidden />
          {paymentLabel[r.pay]}
        </span>
      )
    } },
]

