import { ChevronDown, ChevronUp, MoreHorizontal, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { StaffAvatar } from '@/components/StaffAvatar'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { baht } from '@/lib/format'
import { fullName, weekdayLabels } from '@/lib/staff'
import { useStore } from '@/mock/store'
import type { Staff, StaffType } from '@/types'
import { ConfirmDelete } from '../services/ConfirmDelete'
import { StaffDialog } from './StaffDialog'
import { StaffTypeDialog } from './StaffTypeDialog'

const INACTIVE = '__inactive'

// จ.–ศ. / ทุกวัน / จ. พ. ส. (วันติดกันตั้งแต่ 3 วันย่อเป็นช่วง)
function daysText(days: number[]) {
  if (days.length === 7) return 'ทุกวัน'
  const runs: number[][] = []
  for (const d of days) {
    if (runs.at(-1)?.at(-1) === d - 1) runs.at(-1)!.push(d)
    else runs.push([d])
  }
  return runs.map((r) => (r.length >= 3 ? `${weekdayLabels[r[0]]}–${weekdayLabels[r.at(-1)!]}` : r.map((d) => weekdayLabels[d]).join(' '))).join(' ')
}

/** ตั้งค่า > หมอนวด: รายชื่อจัดกลุ่มตามประเภท + พักงาน/เลิกจ้าง */
export function StaffPage() {
  const { staff, staffTypes, services, saveStaff, deleteStaff, deleteStaffType } = useStore()
  const [q, setQ] = useState('')
  // กลุ่มพักงานพับไว้ตอนเริ่ม
  const [open, setOpen] = useState<Record<string, boolean>>({ [INACTIVE]: false })
  const [staffDlg, setStaffDlg] = useState<{ staff?: Staff; typeId?: string } | null>(null)
  const [typeDlg, setTypeDlg] = useState<{ type?: StaffType } | null>(null)
  const [del, setDel] = useState<{ staff?: Staff; type?: StaffType } | null>(null)
  const needle = q.trim().toLowerCase()
  const match = (s: Staff) => !needle || `${s.nickname} ${fullName(s)}`.toLowerCase().includes(needle)
  const isOpen = (id: string) => open[id] ?? true

  const toggleActive = (s: Staff) => {
    const err = saveStaff({ ...s, active: !s.active })
    if (err) toast.error(err)
    else toast.success(s.active ? `ย้าย ${s.nickname} ไปพักงานแล้ว` : `เรียก ${s.nickname} กลับมาทำงานแล้ว`)
  }

  const skillText = (s: Staff) => (!s.serviceIds ? 'ทำได้ทุกบริการ' : `ทำได้ ${s.serviceIds.filter((id) => services.some((x) => x.id === id)).length} บริการ`)

  const row = (s: Staff) => (
    <li key={s.id} className={`flex items-center gap-3 rounded-xl border border-wood-100 bg-white px-3 py-2.5 ${s.active ? '' : 'bg-wood-50/60 text-ink/70'}`}>
      <StaffAvatar name={s.nickname} photo={s.photo} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{s.nickname}{fullName(s) && <span className="ml-2 font-normal text-ink/60">{fullName(s)}</span>}</span>
        <span className="block truncate text-sm text-ink/60">{daysText(s.workDays)} · {skillText(s)}{s.phone && ` · ${s.phone}`}</span>
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`เมนู ${s.nickname}`}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => setStaffDlg({ staff: s })}><Pencil /> แก้ไข</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => toggleActive(s)}><Power /> {s.active ? 'ย้ายไปพักงาน/เลิกจ้าง' : 'กลับมาทำงาน'}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDel({ staff: s })}><Trash2 /> ลบ</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )

  const section = (id: string, title: string, list: Staff[], opts: { sub?: string; menu?: React.ReactNode; empty?: string }) => {
    const expanded = isOpen(id)
    return (
      <section key={id} className="rounded-xl bg-white/60 p-3" aria-label={title}>
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">{title} <span className="font-normal text-ink/60">({list.length} คน)</span></h2>
          {opts.sub && <span className="text-sm text-ink/60">{opts.sub}</span>}
          <span className="ml-auto flex items-center">
            {opts.menu}
            <Button variant="ghost" size="icon" aria-expanded={expanded} aria-label={`${expanded ? 'พับ' : 'กาง'}กลุ่ม ${title}`} onClick={() => setOpen((o) => ({ ...o, [id]: !expanded }))}>
              {expanded ? <ChevronUp /> : <ChevronDown />}
            </Button>
          </span>
        </div>
        {expanded && (list.length ? <ul className="mt-2 space-y-2">{list.map(row)}</ul> : <p className="mt-2 px-1 text-sm text-ink/60">{opts.empty ?? 'ยังไม่มีหมอในกลุ่มนี้'}</p>)}
      </section>
    )
  }

  const confirmTitle = del?.staff ? `ลบ ${del.staff.nickname}?` : `ลบประเภท ${del?.type?.name}?`

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="mr-auto text-2xl font-semibold">หมอนวด</h1>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
          <Input className="w-52 pl-9" aria-label="ค้นหาหมอนวด" placeholder="ค้นหาหมอนวด" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button><Plus /> สร้างหมอนวด <ChevronDown /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onSelect={() => setStaffDlg({})}>หมอนวด</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setTypeDlg({})}>ประเภทหมอนวด</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="max-w-4xl space-y-3">
        {staffTypes.map((t) =>
          section(t.id, t.name, staff.filter((s) => s.active && s.typeId === t.id && match(s)), {
            sub: `ประกันมือ ฿${baht(t.guarantee)}/วัน · ค่ารีเควส ฿${baht(t.requestFee)}/ครั้ง`,
            menu: (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`เมนูประเภท ${t.name}`}><MoreHorizontal /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onSelect={() => setStaffDlg({ typeId: t.id })}><Plus /> เพิ่มหมอในประเภทนี้</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setTypeDlg({ type: t })}><Pencil /> แก้ไขประเภท</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setDel({ type: t })}><Trash2 /> ลบประเภท</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ),
          }),
        )}
        {section(INACTIVE, 'หมอนวดพักงานหรือเลิกจ้าง', staff.filter((s) => !s.active && match(s)), { empty: 'ไม่มีหมอที่พักงานหรือเลิกจ้าง' })}
      </div>

      {staffDlg && <StaffDialog staff={staffDlg.staff} typeId={staffDlg.typeId} onClose={() => setStaffDlg(null)} />}
      {typeDlg && <StaffTypeDialog type={typeDlg.type} onClose={() => setTypeDlg(null)} />}
      {del && <ConfirmDelete title={confirmTitle} onConfirm={() => (del.staff ? deleteStaff(del.staff.id) : deleteStaffType(del.type!.id))} onClose={() => setDel(null)} />}
    </div>
  )
}
