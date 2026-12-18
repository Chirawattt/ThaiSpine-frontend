import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { matchCustomers } from '@/lib/customer'
import { useStore } from '@/mock/store'
import { CustomerDialog } from '../customers/CustomerDialog'
import { LinkedChip } from '../customers/LinkedChip'
import { card } from '../payment/Checkout'
import type { Buyer } from './useBuyer'

export function BuyerFields({ buyer, title, required, note, onNote }: { buyer: Buyer; title: string; required?: boolean; note: string; onNote: (v: string) => void }) {
  const { customers } = useStore()
  const [creating, setCreating] = useState(false)
  const { linked, name, phone } = buyer
  const found = linked ? [] : matchCustomers(customers, name, phone)

  return (
    <section className={`${card} space-y-2`} aria-label={title}>
      <h2 className="text-sm font-medium">{title} <span className="font-normal text-ink/60">{required ? '(จำเป็น)' : '(ไม่บังคับ)'}</span></h2>
      <div className="flex flex-wrap items-center gap-2">
        <Input className="w-40" inputMode="tel" aria-label={`เบอร์โทร${title}`} placeholder={linked?.phone ?? 'เบอร์โทร'} value={phone} onChange={(e) => buyer.setPhone(e.target.value)} />
        <Input className="w-44" aria-label={`ชื่อ${title}`} placeholder={linked?.nickname ?? 'ชื่อ / ชื่อเล่น'} value={name} onChange={(e) => buyer.setName(e.target.value)} />
        {linked ? (
          <LinkedChip customer={linked} label="ยกเลิกการผูกลูกค้า" onClear={buyer.clear} />
        ) : (
          <Button variant="outline" size="icon" aria-label="สร้างลูกค้าใหม่" title="สร้างลูกค้าใหม่" onClick={() => setCreating(true)}><UserPlus /></Button>
        )}
      </div>
      {found.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="ลูกค้าที่ตรงกับที่พิมพ์">
          {found.map((c) => (
            <li key={c.id}><Button variant="outline" size="sm" onClick={() => buyer.pick(c)}>{c.nickname}{c.phone && ` · ${c.phone}`}</Button></li>
          ))}
        </ul>
      )}
      <Input aria-label="หมายเหตุ" placeholder="หมายเหตุ" maxLength={200} value={note} onChange={(e) => onNote(e.target.value)} />
      {creating && <CustomerDialog prefill={{ nickname: name, phone }} onSaved={buyer.setCustomerId} onClose={() => setCreating(false)} />}
    </section>
  )
}
