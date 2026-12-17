import { HandCoins, Users } from 'lucide-react'
import { useState } from 'react'
import { Tabs } from '../SettingsShell'
import { CommissionTab } from './CommissionTab'
import { StaffTab } from './StaffTab'

type Tab = 'list' | 'commission'

/** ตั้งค่า > หมอนวด: ชื่อหน้าบนสุด; บรรทัดถัดไป = แท็บ (ซ้าย) + เครื่องมือของแต่ละแท็บ (ขวา) */
export function StaffPage() {
  const [tab, setTab] = useState<Tab>('list')
  const lead = <Tabs className="" value={tab} onChange={setTab} tabs={[{ value: 'list', label: 'รายชื่อ', icon: Users }, { value: 'commission', label: 'ค่ามือหมอนวด', icon: HandCoins }]} />
  return (
    <div className="flex h-full min-w-0 flex-col">
      <h1 className="px-5 pt-5 text-2xl font-semibold">หมอนวด</h1>
      <div className="min-h-0 flex-1">{tab === 'list' ? <StaffTab lead={lead} /> : <CommissionTab lead={lead} />}</div>
    </div>
  )
}
