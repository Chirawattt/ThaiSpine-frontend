import { ArrowDownToLine, ArrowUpFromLine, Banknote, Download, History, List, Lock, LockOpen, Minus, Plus, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ColumnMenu, DataTable } from '@/components/DataTable'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cashInTotal, cashOutTotal, cashRows, drawerCash, shiftRound } from '@/lib/cashier'
import { baht, hhmm } from '@/lib/format'
import { downloadCsv, useDataTable } from '@/lib/table'
import { useStore } from '../../mock/store'
import { CashDialog } from './CashDialog'
import { cashColumns } from './cashColumns'
import { ShiftCountModal } from './ShiftCountModal'
import { ShiftHistory } from './ShiftHistory'

const seg = 'px-3.5 data-[state=on]:bg-wood-100 data-[state=on]:text-wood-900'

export function CashierPage() {
  const { shift, withShift, closeShift } = useStore()
  const [tab, setTab] = useState<'now' | 'history'>('now')
  // จำว่าจะปิดกะไหน: เครื่องอื่นปิดไปก่อน หน้าต่างต้องไม่เด้งกลับมาตอนเปิดกะใหม่
  const [closing, setClosing] = useState<string | null>(null)

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-5">
        <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold">แคชเชียร์</h1>
          <ToggleGroup type="single" variant="outline" spacing={0} value={tab} onValueChange={(v) => v && setTab(v as typeof tab)} aria-label="มุมมอง">
            <ToggleGroupItem value="now" className={seg}><Banknote /> กะปัจจุบัน</ToggleGroupItem>
            <ToggleGroupItem value="history" className={seg}><History /> ประวัติกะ</ToggleGroupItem>
          </ToggleGroup>
          <div className="ml-auto flex items-center gap-3">
            {shift ? (
              <>
                <span className="flex items-center gap-2 text-sm">
                  <span className="size-2.5 rounded-full bg-leaf-600" aria-hidden />
                  รอบที่ {shiftRound(shift)} ของวัน · เปิด {hhmm(shift.openedAt)} น.
                  <span className="text-ink/50">(รหัส {shift.no})</span>
                </span>
                <Button className="bg-danger text-white hover:bg-danger/90" onClick={() => setClosing(shift.no)}><Lock /> ปิดกะ</Button>
              </>
            ) : (
              <Button className="bg-leaf-600 text-white hover:bg-leaf-600/90" onClick={() => withShift(() => {})}><LockOpen /> เปิดกะ</Button>
            )}
          </div>
        </header>

        {tab === 'history' ? <ShiftHistory /> : shift ? <CurrentShift /> : <NoShift />}
      </div>

      {shift && closing === shift.no && (
        <ShiftCountModal
          mode="close"
          expected={drawerCash(shift)}
          onClose={() => setClosing(null)}
          onConfirm={async (counted, note) => {
            const no = shift.no
            const err = await closeShift(counted, note)
            if (err) return void toast.error(err)
            setClosing(null)
            toast.success(`ปิดกะ ${no} แล้ว`)
          }}
        />
      )}
    </div>
  )
}

function NoShift() {
  const { withShift, lastClose } = useStore()
  return (
    <div className="mx-auto mt-10 max-w-md rounded-xl border border-dashed border-wood-200 bg-white px-6 py-10 text-center">
      <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-honey-100 text-honey-500" aria-hidden>
        <Lock className="size-6" />
      </span>
      <p className="font-medium">ยังไม่ได้เปิดกะ</p>
      <p className="mt-1 text-sm text-ink/60">ต้องเปิดกะก่อนจึงจะรับชำระเงิน และนำเงินเข้า/ออกลิ้นชักได้ (รับจองคิวได้ตามปกติ)</p>
      <p className="mt-3 text-sm text-ink/60">ยอดปิดกะครั้งก่อน ฿{baht(lastClose)}</p>
      <Button className="mt-4 bg-leaf-600 text-white hover:bg-leaf-600/90" onClick={() => withShift(() => {})}><LockOpen /> เปิดกะ</Button>
    </div>
  )
}

type Filter = 'all' | 'in' | 'out'

function CurrentShift() {
  const { shift } = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const [dialog, setDialog] = useState<'in' | 'out' | null>(null)
  const all = shift ? cashRows(shift) : []
  const rows = all.filter((r) => filter === 'all' || r.type === filter)
  const table = useDataTable(cashColumns, rows, { storageKey: 'thaispine.cashier.hidden', sortKey: 'time' })
  if (!shift) return null

  return (
    <div className="space-y-4">
      <dl className="grid gap-3 md:grid-cols-3">
        <div className="flex flex-col rounded-xl border border-wood-200 bg-white px-4 py-3">
          <dt className="flex items-center gap-2 text-sm text-ink/60">
            <TileIcon tone="bg-wood-100 text-wood-700"><Wallet /></TileIcon> เงินสดในลิ้นชัก
          </dt>
          <dd className="mt-0.5 text-3xl font-semibold">฿{baht(drawerCash(shift))}</dd>
          <dd className="mt-auto flex justify-between border-t border-wood-100 pt-2 text-sm text-ink/60">
            <span>ยอดเปิดกะ</span>
            <span>฿{baht(shift.counted)}</span>
          </dd>
        </div>
        <Flow label="เงินเข้า" icon={<ArrowDownToLine />} badge="bg-leaf-100 text-leaf-600" value={cashInTotal(shift)} tone="text-leaf-600" action={<Button variant="outline" onClick={() => setDialog('in')}><Plus /> นำเงินเข้า</Button>} />
        <Flow label="เงินออก" icon={<ArrowUpFromLine />} badge="bg-danger/10 text-danger" value={cashOutTotal(shift)} tone="text-danger" action={<Button variant="outline" onClick={() => setDialog('out')}><Minus /> นำเงินออก</Button>} />
      </dl>

      <section>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <ToggleGroup type="single" variant="outline" spacing={0} value={filter} onValueChange={(v) => v && setFilter(v as Filter)} aria-label="กรองรายการ">
            <ToggleGroupItem value="all" className={seg}><List /> ทั้งหมด</ToggleGroupItem>
            <ToggleGroupItem value="in" className={seg}><ArrowDownToLine /> เงินเข้า</ToggleGroupItem>
            <ToggleGroupItem value="out" className={seg}><ArrowUpFromLine /> เงินออก</ToggleGroupItem>
          </ToggleGroup>
          <div className="ml-auto flex gap-2">
            <ColumnMenu table={table} />
            <Button variant="outline" onClick={() => downloadCsv(`แคชเชียร์-${shift.no}.csv`, table)}>
              <Download /> ดาวน์โหลด Excel
            </Button>
          </div>
        </div>
        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-wood-200 bg-white px-6 py-10 text-center text-sm text-ink/60">ยังไม่มีรายการ</div>
        ) : (
          <DataTable table={table} rowKey={(r) => r.id} />
        )}
      </section>

      {dialog && <CashDialog kind={dialog} onClose={() => setDialog(null)} />}
    </div>
  )
}

function TileIcon({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full [&_svg]:size-4 ${tone}`} aria-hidden>
      {children}
    </span>
  )
}

function Flow({ label, icon, badge, value, tone, action }: { label: string; icon: ReactNode; badge: string; value: number; tone: string; action: ReactNode }) {
  return (
    <div className="flex flex-col rounded-xl border border-wood-200 bg-white px-4 py-3">
      <dt className="flex items-center gap-2 text-sm text-ink/60">
        <TileIcon tone={badge}>{icon}</TileIcon> {label}
      </dt>
      <dd className={`mt-0.5 text-3xl font-semibold ${value ? tone : 'text-ink/35'}`}>฿{baht(value)}</dd>
      <div className="mt-auto border-t border-wood-100 pt-2 *:w-full">{action}</div>
    </div>
  )
}
