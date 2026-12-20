import { Briefcase, Globe, MoreHorizontal, Pencil, Plus, Power, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useStore } from '@/mock/store'
import type { CustomerOption, OptionKind } from '@/types'
import { Tabs } from '../SettingsShell'
import { ConfirmDelete } from '../services/ConfirmDelete'
import { optionLabel } from '@/lib/customer'
import { OptionDialog } from './OptionDialog'

/** ตั้งค่า > ลูกค้า: รายการสัญชาติ / อาชีพ ที่ให้เลือกตอนบันทึกลูกค้า */
export function CustomerSettingsPage() {
  const { nationalities, occupations, saveCustomerOption, deleteCustomerOption, customers } = useStore()
  const [kind, setKind] = useState<OptionKind>('nationality')
  const [dlg, setDlg] = useState<{ option?: CustomerOption } | null>(null)
  const [del, setDel] = useState<CustomerOption | null>(null)
  const label = optionLabel[kind]
  const list = kind === 'nationality' ? nationalities : occupations
  const countOf = (o: CustomerOption) => customers.filter((c) => c[kind] === o.name).length

  const row = (o: CustomerOption) => (
    <li key={o.id} className={`flex items-center gap-3 rounded-xl border border-wood-100 bg-white px-4 py-2 ${o.active ? '' : 'text-ink/60'}`}>
      <span className="min-w-0 flex-1 truncate font-medium">{o.name}</span>
      <span className="shrink-0 text-sm text-ink/60">{countOf(o)} คน</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`เมนู ${o.name}`}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={() => setDlg({ option: o })}><Pencil /> แก้ไข</DropdownMenuItem>
          <DropdownMenuItem onSelect={async () => { const err = await saveCustomerOption(kind, { ...o, active: !o.active }); if (err) toast.error(err); else toast.success(o.active ? `ปิดใช้งาน ${o.name} แล้ว` : `เปิดใช้งาน ${o.name} แล้ว`) }}><Power /> {o.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDel(o)}><Trash2 /> ลบ</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )

  const on = list.filter((o) => o.active)
  const off = list.filter((o) => !o.active)

  return (
    <div className="h-full overflow-auto p-5">
      <h1 className="mb-4 text-2xl font-semibold">ลูกค้า</h1>
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Tabs className="" value={kind} onChange={setKind} tabs={[{ value: 'nationality', label: 'สัญชาติ', icon: Globe }, { value: 'occupation', label: 'อาชีพ', icon: Briefcase }]} />
        <Button className="ml-auto" onClick={() => setDlg({})}><Plus /> สร้าง{label}</Button>
      </header>

      <section aria-label={`${label}ที่ใช้งาน`}>
        {on.length ? <ul className="grid gap-2 lg:grid-cols-2">{on.map(row)}</ul> : <p className="text-ink/70">ยังไม่มี{label}ที่ใช้งาน กด “สร้าง{label}” เพื่อเริ่มต้น</p>}
      </section>

      <section aria-label={`${label}ที่ปิดใช้งาน`} className="mt-6">
        <h2 className="mb-2 font-semibold">{label}ที่ปิดใช้งาน <span className="font-normal text-ink/60">({off.length})</span></h2>
        {off.length ? <ul className="grid gap-2 lg:grid-cols-2">{off.map(row)}</ul> : <p className="text-sm text-ink/60">ไม่มี</p>}
      </section>

      {dlg && <OptionDialog kind={kind} option={dlg.option} onClose={() => setDlg(null)} />}
      {del && <ConfirmDelete title={`ลบ ${del.name}?`} onConfirm={() => deleteCustomerOption(kind, del.id)} onClose={() => setDel(null)} />}
    </div>
  )
}
