import { UserRound, X } from 'lucide-react'
import { genderLabel } from '@/lib/customer'
import type { Customer } from '@/types'

/** ลูกค้าที่ผูกกับใบจอง/บิลขาย + ปุ่มเลิกผูก */
export function LinkedChip({ customer: c, label, onClear }: { customer: Customer; label: string; onClear: () => void }) {
  return (
    <span className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-leaf-100 pr-1 pl-2.5 text-sm">
      <UserRound className="size-4 text-leaf-600" aria-hidden />
      {[c.nickname, c.gender && genderLabel[c.gender], c.ageRange, c.nationality].filter(Boolean).join(' · ')}
      <button type="button" className="grid size-8 shrink-0 place-items-center rounded-md text-ink/50 outline-none hover:text-danger focus-visible:ring-3 focus-visible:ring-ring/50" aria-label={label} onClick={onClear}><X className="size-4" /></button>
    </span>
  )
}
