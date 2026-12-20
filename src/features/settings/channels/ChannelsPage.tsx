import { Building2, ChevronDown, ChevronUp, CreditCard, Footprints, HandCoins, Headset, Landmark, MoreHorizontal, Pencil, Plus, Power, Trash2, Wallet, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Switch } from '@/components/ui/switch'
import { useStore } from '@/mock/store'
import type { Channel, PayChannel } from '@/types'
import { Tabs } from '../SettingsShell'
import { ConfirmDelete } from '../services/ConfirmDelete'
import { ChannelDialog } from './ChannelDialog'
import { PayChannelDialog } from './PayChannelDialog'

type Tab = 'booking' | 'pay'
interface RowData { id: string; name: string; sub?: string; logo?: string; icon: LucideIcon; active: boolean; actions?: { edit: () => void; toggle: () => void; del: () => void } }

/** ตั้งค่า > ช่องทางการจอง/รับเงิน */
export function ChannelsPage() {
  const { channels, saveChannel, deleteChannel, payChannels, savePayChannel, deletePayChannel, settings, saveSettings } = useStore()
  const [tab, setTab] = useState<Tab>('booking')
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const [dlg, setDlg] = useState<{ channel?: Channel; kind?: 'booking' | 'agency'; pay?: PayChannel; method?: PayChannel['method']; newPay?: boolean; newBooking?: boolean } | null>(null)
  const [del, setDel] = useState<{ title: string; run: () => Promise<string | null> } | null>(null)

  const result = async (label: string, active: boolean, saving: Promise<string | null>) => {
    const err = await saving
    return err ? toast.error(err) : toast.success(active ? `เปิดใช้งาน ${label} แล้ว` : `ปิดใช้งาน ${label} แล้ว`)
  }
  const setting = async (patch: Partial<typeof settings>) => {
    const err = await saveSettings({ ...settings, ...patch })
    return err ? toast.error(err) : toast.success('บันทึกการตั้งค่าแล้ว')
  }

  const row = (r: RowData) => (
    <li key={r.id} className={`flex min-w-0 items-center gap-3 rounded-lg border border-wood-100 bg-white px-3.5 py-2 ${r.active ? '' : 'text-ink/60'}`}>
      {r.logo ? <img src={r.logo} alt="" className="size-7 shrink-0 rounded object-contain" /> : <r.icon className="size-5 shrink-0 text-ink/50" aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{r.name}</span>
        {r.sub && <span className="block truncate text-sm text-ink/60">{r.sub}</span>}
      </span>
      {!r.active && <span className="shrink-0 rounded-full bg-wood-100 px-2.5 py-0.5 text-sm text-ink/70">ปิดใช้งาน</span>}
      {r.actions ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`เมนู ${r.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={r.actions.edit}><Pencil /> แก้ไข</DropdownMenuItem>
            <DropdownMenuItem onSelect={r.actions.toggle}><Power /> {r.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={r.actions.del}><Trash2 /> ลบ</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : <span className="size-9 shrink-0" aria-hidden />}
    </li>
  )

  const group = (id: string, title: string, Icon: LucideIcon, rows: RowData[], extra?: ReactNode) => (
    <section key={id} aria-label={title} className="overflow-hidden rounded-xl border border-wood-100 bg-white">
      <header className="flex items-center gap-3 bg-wood-50 px-4 py-2.5">
        <Icon className="size-5 shrink-0 text-wood-800" aria-hidden />
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="rounded-full bg-wood-100 px-2.5 py-0.5 text-sm text-ink/70">{rows.length} ช่องทาง</span>
        <span className="ml-auto flex items-center gap-3">
          {extra}
          <Button variant="ghost" size="icon" aria-expanded={!shut[id]} aria-label={`${shut[id] ? 'กาง' : 'พับ'} ${title}`} onClick={() => setShut((s) => ({ ...s, [id]: !s[id] }))}>{shut[id] ? <ChevronDown /> : <ChevronUp />}</Button>
        </span>
      </header>
      {!shut[id] && (rows.length ? <ul className="grid gap-2 p-3 lg:grid-cols-2">{rows.map(row)}</ul> : <p className="px-4 py-3 text-sm text-ink/60">ยังไม่มีช่องทาง</p>)}
    </section>
  )
  const switchFor = (label: string, on: boolean, onChange: (v: boolean) => void) => (
    <label className="relative flex items-center gap-2 text-sm"><Switch checked={on} onCheckedChange={onChange} aria-label={label} />{label}</label>
  )

  const bookingRow = (c: Channel): RowData => ({
    id: c.id, name: c.name, icon: c.kind === 'agency' ? Building2 : c.kind === 'walkin' ? Footprints : Headset, active: c.active,
    sub: c.kind === 'agency' ? [c.commission != null ? `คอมมิชชัน ${c.commission}%` : '', c.payDay ? `จ่ายทุกวันที่ ${c.payDay}` : ''].filter(Boolean).join(' · ') || undefined : undefined,
    actions: c.kind === 'walkin' ? undefined : { edit: () => setDlg({ channel: c }), toggle: () => result(c.name, !c.active, saveChannel({ ...c, active: !c.active })), del: () => setDel({ title: `ลบ ${c.name}?`, run: () => deleteChannel(c.id) }) },
  })
  const payRow = (p: PayChannel): RowData => ({
    id: p.id, name: p.name, icon: p.method === 'card' ? CreditCard : p.method === 'transfer' ? Landmark : Wallet, active: p.active, logo: p.logo,
    sub: p.method === 'transfer' ? [p.accountNo, p.accountName].filter(Boolean).join(' · ') : undefined,
    actions: { edit: () => setDlg({ pay: p }), toggle: () => result(p.name, !p.active, savePayChannel({ ...p, active: !p.active })), del: () => setDel({ title: `ลบ ${p.name}?`, run: () => deletePayChannel(p.id) }) },
  })
  const kindRows = (k: Channel['kind']) => channels.filter((c) => c.kind === k).map(bookingRow)
  const payRows = (m: PayChannel['method']) => payChannels.filter((p) => p.method === m).map(payRow)

  return (
    <div className="h-full overflow-auto p-5">
      <h1 className="mb-4 text-2xl font-semibold">ช่องทางการจอง/รับเงิน</h1>
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Tabs className="" value={tab} onChange={setTab} tabs={[{ value: 'booking', label: 'การจอง', icon: Headset }, { value: 'pay', label: 'ช่องทางการรับเงิน', icon: HandCoins }]} />
        <Button className="ml-auto" onClick={() => setDlg(tab === 'booking' ? { newBooking: true } : { newPay: true })}><Plus /> {tab === 'booking' ? 'สร้างช่องทางการจอง' : 'สร้างช่องทางการรับเงิน'}</Button>
      </header>

      <div className="space-y-4">
        {tab === 'booking' ? (
          <>
            {group('booking', 'Booking', Headset, kindRows('booking'))}
            {group('agency', 'Agency', Building2, kindRows('agency'), switchFor('บังคับให้กรอกรหัสเอเจนซี่', settings.requireAgencyRef, (v) => setting({ requireAgencyRef: v })))}
            {group('walkin', 'Walk-in', Footprints, kindRows('walkin'))}
          </>
        ) : (
          <>
            {group('cash', 'เงินสด', HandCoins, [{ id: 'cash', name: 'เงินสด', icon: HandCoins, active: true }])}
            {group('card', 'บัตรเครดิต', CreditCard, payRows('card'), switchFor('บังคับให้ระบุประเภทบัตรเครดิต', settings.requireCardType, (v) => setting({ requireCardType: v })))}
            {group('transfer', 'เงินโอน', Landmark, payRows('transfer'))}
            {group('ewallet', 'E-Wallet', Wallet, payRows('ewallet'))}
          </>
        )}
      </div>

      {dlg && (dlg.channel || dlg.newBooking) && <ChannelDialog channel={dlg.channel} kind={dlg.kind} onClose={() => setDlg(null)} />}
      {dlg && (dlg.pay || dlg.newPay) && <PayChannelDialog channel={dlg.pay} method={dlg.method} onClose={() => setDlg(null)} />}
      {del && <ConfirmDelete title={del.title} onConfirm={del.run} onClose={() => setDel(null)} />}
    </div>
  )
}
