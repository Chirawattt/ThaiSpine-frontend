import { CirclePlus, HandHeart, Package } from 'lucide-react'
import { useState } from 'react'
import { salesEnabled } from '@/lib/features'
import { Tabs } from '../SettingsShell'
import { AddonsTab } from './AddonsTab'
import { ProductsTab } from './ProductsTab'
import { ServicesPage } from './ServicesPage'

type Tab = 'services' | 'addons' | 'products'

/** ตั้งค่า > บริการ: ชื่อหน้าบนสุด; บรรทัดถัดไป = แท็บ บริการ / บริการเสริม / สินค้า (ซ้าย) + ค้นหา + ปุ่มสร้าง (ขวา — แต่ละแท็บวางเอง) */
export function CatalogPage() {
  const [tab, setTab] = useState<Tab>('services')
  const lead = <Tabs className="" value={tab} onChange={setTab} tabs={[{ value: 'services', label: 'บริการ', icon: HandHeart }, { value: 'addons', label: 'บริการเสริม', icon: CirclePlus }, ...(salesEnabled ? [{ value: 'products' as const, label: 'สินค้า', icon: Package }] : [])]} />
  return (
    <div className="flex h-full min-w-0 flex-col">
      <h1 className="px-5 pt-5 text-2xl font-semibold">บริการ</h1>
      <div className="min-h-0 flex-1">
        {tab === 'services' && <ServicesPage lead={lead} />}
        {tab === 'addons' && <AddonsTab lead={lead} />}
        {tab === 'products' && <ProductsTab lead={lead} />}
      </div>
    </div>
  )
}
