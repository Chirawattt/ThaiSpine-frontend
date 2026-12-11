import { Tag, Ticket } from 'lucide-react'
import { useState } from 'react'
import { Tabs } from '../SettingsShell'
import { PlansTab } from './PlansTab'
import { VouchersTab } from './VouchersTab'

type Tab = 'plans' | 'vouchers'

/** ตั้งค่า > แพ็กเกจ / วอเชอร์: ชื่อหน้าบนสุด; บรรทัดถัดไป = แท็บ (ซ้าย) + ค้นหา/กรอง/ปุ่มสร้าง (ขวา — แต่ละแท็บวางเอง) */
export function PackagesPage() {
  const [tab, setTab] = useState<Tab>('plans')
  const lead = <Tabs className="" value={tab} onChange={setTab} tabs={[{ value: 'plans', label: 'แพ็กเกจ', icon: Tag }, { value: 'vouchers', label: 'วอเชอร์', icon: Ticket }]} />
  return (
    <div className="flex h-full min-w-0 flex-col">
      <h1 className="px-5 pt-5 text-2xl font-semibold">แพ็กเกจ / วอเชอร์</h1>
      <div className="min-h-0 flex-1">
        {tab === 'plans' ? <PlansTab lead={lead} /> : <VouchersTab lead={lead} />}
      </div>
    </div>
  )
}
