import { ArrowLeft, Calculator, CalendarCheck, CalendarPlus, Clock, HandHeart, HeartPulse, Pencil, Plus, ReceiptText, Tag, Ticket, User, Wallet, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ColumnMenu, DataTable } from '@/components/DataTable'
import { StaffAvatar } from '@/components/StaffAvatar'
import { Button } from '@/components/ui/button'
import { salesEnabled } from '@/lib/features'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { customerStats, fullName, genderLabel } from '@/lib/customer'
import { baht, hhmm, thaiDateLong, thaiDateShort, todayISO } from '@/lib/format'
import { useDataTable } from '@/lib/table'
import { useStore } from '@/mock/store'
import { OrderDrawer } from '../board/OrderDrawer'
import { orderColumns, statusMark, toRow } from '../history/orderColumns'
import { CustomerDialog } from './CustomerDialog'
import { PackageHistory } from './PackageHistory'

export function CustomerDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { customers, orders, staff, services, channels, customerPackages, withShift, addCustomerNote } = useStore()
  const today = todayISO()
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  // กลับจากหน้าขายแพ็กเกจ เปิดแท็บตามที่ซื้อ
  const location = useLocation()
  const [tab, setTab] = useState<'orders' | 'packages'>(() => (location.state as { tab?: 'orders' | 'packages' } | null)?.tab ?? 'orders')

  const c = customers.find((x) => x.id === id)
  const s = c ? customerStats(c, orders, today) : null
  const packages = customerPackages.filter((p) => p.customerId === id)
  const table = useDataTable(orderColumns, s ? s.orders.map((o) => toRow(o, staff, services, channels)) : [], {
    storageKey: 'thaispine.customer-orders.hidden',
    sortKey: 'when',
    dir: -1,
    defaultHidden: ['names', 'phone'],
  })

  if (!c || !s)
    return (
      <div className="p-8 text-center">
        <p className="font-medium">ไม่พบลูกค้านี้</p>
        <Button asChild variant="outline" className="mt-3">
          <Link to="/customers">กลับไปหน้าลูกค้า</Link>
        </Button>
      </div>
    )

  const tabs = (
    <ToggleGroup type="single" variant="outline" spacing={0} value={tab} onValueChange={(v) => v && setTab(v as typeof tab)} aria-label="ประวัติ">
      <ToggleGroupItem value="orders" className="px-3.5 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900">
        <ReceiptText aria-hidden /> ออเดอร์ ({s.orders.length})
      </ToggleGroupItem>
      <ToggleGroupItem value="packages" className="px-3.5 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900">
        <Ticket aria-hidden /> แพ็กเกจ ({packages.length})
      </ToggleGroupItem>
    </ToggleGroup>
  )
  const addNote = async () => {
    if (!note.trim()) return
    const err = await addCustomerNote(c.id, note.trim())
    // ไม่สำเร็จ = เก็บข้อความไว้ให้กดใหม่
    if (err) toast.error(err)
    else setNote('')
  }

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-auto p-5">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button variant="ghost" size="icon" aria-label="กลับไปหน้าลูกค้า" title="กลับไปหน้าลูกค้า" onClick={() => navigate('/customers')}>
            <ArrowLeft />
          </Button>
          <StaffAvatar name={c.nickname} />
          <div className="min-w-0">
            <h1 className="truncate text-xl leading-tight font-semibold">{c.nickname}</h1>
            <p className="text-xs text-ink/55">สมาชิก #{c.memberCode} · สร้างเมื่อ {thaiDateShort(c.createdAt)}</p>
          </div>
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> แก้ไขข้อมูล
            </Button>
            {salesEnabled && (
              <Button variant="outline" onClick={() => withShift(() => navigate(`/sale/package?customer=${c.id}`))}>
                <Tag /> ขายแพ็กเกจ
              </Button>
            )}
            <Button onClick={() => navigate(`/booking?customer=${c.id}`)}>
              <CalendarPlus /> จองคิว
            </Button>
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={Wallet} label="ยอดซื้อรวม" value={`฿${baht(s.spent)}`} />
          <Stat icon={CalendarCheck} label="จำนวนครั้งที่มา" value={`${s.visits} ครั้ง`} />
          <Stat icon={Calculator} label="เฉลี่ยต่อครั้ง" value={s.visits ? `฿${baht(Math.round(s.spent / s.visits))}` : '—'} />
          <Stat icon={Clock} label="มาล่าสุด" value={s.last ? thaiDateShort(s.last.date) : '—'} sub={s.last ? `${hhmm(s.last.start)} น.` : 'ยังไม่เคยมาใช้บริการ'} />
        </dl>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card icon={User} title="ข้อมูลลูกค้า">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <Info label="เบอร์โทร" value={c.phone} />
              <Info label="ชื่อ-นามสกุล" value={fullName(c)} />
              <Info label="เพศ" value={c.gender && genderLabel[c.gender]} />
              <Info label="ช่วงอายุ" value={c.ageRange} />
              <Info label="สัญชาติ" value={c.nationality} />
              <Info label="วันเกิด" value={c.birthday && thaiDateLong(c.birthday)} />
              <Info label="อาชีพ" value={c.occupation} />
              <Info label="อีเมล" value={c.email} />
              <Info label="LINE ID" value={c.lineId} />
              <Info label="เลขผู้เสียภาษี" value={c.taxId} />
              <Info label="ที่อยู่" value={c.address} />
            </dl>
          </Card>

          <Card icon={HeartPulse} title="ความต้องการพิเศษ">
            {c.notes.length === 0 ? (
              <p className="text-sm text-ink/55">ยังไม่มีบันทึก</p>
            ) : (
              <ol className="space-y-2">
                {[...c.notes].reverse().map((n, i) => (
                  <li key={i} className={`rounded-lg px-3 py-2 text-sm ${i === 0 ? 'bg-honey-100' : 'bg-wood-50 text-ink/70'}`}>
                    <p>{n.text}</p>
                    <p className="mt-0.5 text-xs text-ink/50">{thaiDateShort(n.at)}{i === 0 && ' · ล่าสุด'}</p>
                  </li>
                ))}
              </ol>
            )}
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                addNote()
              }}
            >
              <Input aria-label="เพิ่มความต้องการพิเศษ" placeholder="เพิ่มบันทึกใหม่" value={note} onChange={(e) => setNote(e.target.value)} />
              <Button type="submit" variant="outline" disabled={!note.trim()}>
                <Plus /> เพิ่ม
              </Button>
            </form>
          </Card>

          <Card icon={HandHeart} title="หมอประจำ และบริการที่ใช้บ่อย">
            <Ranking
              empty="ยังไม่มีข้อมูล"
              items={s.topStaff.map(([sid, n]) => {
                const st = staff.find((x) => x.id === sid)!
                return { key: sid, icon: <StaffAvatar name={st.nickname} photo={st.photo} />, label: st.nickname, n }
              })}
            />
            <h3 className="mt-4 mb-2 text-sm font-medium text-ink/60">บริการ</h3>
            <Ranking empty="ยังไม่มีข้อมูล" items={s.topServices.map(([sv, n]) => ({ key: sv, label: services.find((x) => x.id === sv)?.name ?? sv, n }))} />
          </Card>
        </div>

        <section>
          {tab === 'packages' ? (
            <PackageHistory packages={packages} today={today} tabs={tabs} />
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between gap-2">
                {tabs}
                <ColumnMenu table={table} />
              </div>
              {s.orders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-wood-200 bg-white px-6 py-10 text-center text-sm text-ink/60">ยังไม่มีออเดอร์ กด "จองคิว" เพื่อจองให้ลูกค้าคนนี้</div>
              ) : (
                <DataTable table={table} rowKey={(r) => r.o.id} onRowClick={(r) => setSelected(r.o.id)} rowMark={statusMark} rowClassName={(r) => (r.o.status === 'cancelled' ? 'text-ink/45' : '')} />
              )}
            </>
          )}
        </section>
      </div>

      {editing && <CustomerDialog customer={c} onClose={() => setEditing(false)} />}
      {selected && <OrderDrawer orderId={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

function Stat({ icon: Icon, label, value, sub }: { icon: LucideIcon; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-wood-200 bg-white px-4 py-3">
      <dt className="flex items-center gap-1.5 text-sm text-ink/60"><Icon className="size-4 text-wood-600" aria-hidden />{label}</dt>
      <dd className="mt-0.5 text-2xl font-semibold">{value}</dd>
      {sub && <dd className="text-xs text-ink/55">{sub}</dd>}
    </div>
  )
}

function Card({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-wood-200 bg-white p-4">
      <h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon className="size-4.5 text-wood-600" aria-hidden />{title}</h2>
      {children}
    </section>
  )
}

function Info({ label, value }: { label: string; value?: string }) {
  return (
    <>
      <dt className="text-ink/55">{label}</dt>
      <dd className={value ? '' : 'text-ink/35'}>{value || 'ไม่ระบุ'}</dd>
    </>
  )
}

function Ranking({ items, empty }: { items: { key: string; label: string; n: number; icon?: ReactNode }[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-ink/55">{empty}</p>
  return (
    <ol className="space-y-2">
      {items.map((it) => (
        <li key={it.key} className="flex items-center gap-2.5 text-sm">
          {it.icon}
          <span className="flex-1 font-medium">{it.label}</span>
          <span className="text-ink/55">{it.n} ครั้ง</span>
        </li>
      ))}
    </ol>
  )
}
