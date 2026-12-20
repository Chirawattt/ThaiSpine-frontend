import { ChevronDown, ChevronUp, MoreHorizontal, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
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
// ชื่อ | วันทำงาน | บริการที่ทำได้ | ติดต่อ | เมนู — จอแคบเหลือ ชื่อ + เมนู (รายละเอียดย้ายไปบรรทัดล่าง)
const GRID = 'grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.4fr)_2.5rem]'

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

/** แท็บรายชื่อ: รายชื่อจัดกลุ่มตามประเภท + พักงาน/เลิกจ้าง */
export function StaffTab({ lead }: { lead: ReactNode }) {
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

  const toggleActive = async (s: Staff) => {
    const err = await saveStaff({ ...s, active: !s.active })
    if (err) toast.error(err)
    else toast.success(s.active ? `ย้าย ${s.nickname} ไปพักงานแล้ว` : `เรียก ${s.nickname} กลับมาทำงานแล้ว`)
  }

  const skillText = (s: Staff) => {
    if (!s.serviceIds) return 'ทุกบริการ'
    const names = services.filter((x) => s.serviceIds!.includes(x.id)).map((x) => x.name)
    return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ') || '–'
  }
  const skillTitle = (s: Staff) => (s.serviceIds ? services.filter((x) => s.serviceIds!.includes(x.id)).map((x) => x.name).join(', ') : 'ทำได้ทุกบริการ')

  const row = (s: Staff) => (
    <li key={s.id} className={`${GRID} border-t border-wood-100 px-4 py-2.5 ${s.active ? '' : 'text-ink/70'}`}>
      <span className="flex min-w-0 items-center gap-3">
        <StaffAvatar name={s.nickname} photo={s.photo} />
        <span className="min-w-0">
          <span className="block truncate font-medium">{s.nickname}</span>
          <span className="block truncate text-sm text-ink/60">{fullName(s)}<span className="md:hidden">{fullName(s) && ' · '}{daysText(s.workDays)} · {skillText(s)}</span></span>
        </span>
      </span>
      <span className="hidden text-sm md:block">{daysText(s.workDays)}</span>
      <span className="hidden truncate text-sm md:block" title={skillTitle(s)}>{skillText(s)}</span>
      <span className="hidden min-w-0 text-sm md:block">
        {s.phone || s.email ? (
          <>
            {s.phone && <span className="block truncate">{s.phone}</span>}
            {s.email && <span className="block truncate text-ink/60">{s.email}</span>}
          </>
        ) : <span className="text-ink/50">–</span>}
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

  // การ์ดต่อประเภท: แถบหัว (ชื่อ + ตัวเลขของประเภท + เมนู) แล้วแถวหมอเรียงต่อกันในการ์ดเดียวกัน
  const section = (id: string, title: string, list: Staff[], opts: { facts?: string[]; menu?: React.ReactNode; empty?: string; muted?: boolean }) => {
    const expanded = isOpen(id)
    return (
      <section key={id} aria-label={title} className={`overflow-hidden rounded-xl border bg-white shadow-sm ${opts.muted ? 'border-dashed border-wood-200' : 'border-wood-200'}`}>
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 ${opts.muted ? 'bg-wood-50/50' : 'bg-wood-50'}`}>
          <h2 className="text-lg font-semibold">{title}</h2>
          <span className="rounded-full bg-wood-100 px-2.5 py-0.5 text-sm text-wood-900">{list.length} คน</span>
          {opts.facts?.map((f) => <span key={f} className="rounded-full border border-wood-200 bg-white px-2.5 py-0.5 text-sm text-ink/80">{f}</span>)}
          <span className="ml-auto flex items-center">
            {opts.menu}
            <Button variant="ghost" size="icon" aria-expanded={expanded} aria-label={`${expanded ? 'พับ' : 'กาง'}กลุ่ม ${title}`} onClick={() => setOpen((o) => ({ ...o, [id]: !expanded }))}>
              {expanded ? <ChevronUp /> : <ChevronDown />}
            </Button>
          </span>
        </div>
        {expanded &&
          (list.length ? (
            <>
              <div className={`${GRID} border-t border-wood-100 px-4 py-1.5 text-sm text-ink/70 max-md:hidden`} aria-hidden>
                <span>ชื่อ</span><span>วันทำงาน</span><span>บริการที่ทำได้</span><span>ติดต่อ</span><span />
              </div>
              <ul>{list.map(row)}</ul>
            </>
          ) : (
            <p className="border-t border-wood-100 px-4 py-3 text-sm text-ink/60">{opts.empty ?? 'ยังไม่มีหมอในกลุ่มนี้'}</p>
          ))}
      </section>
    )
  }

  const confirmTitle = del?.staff ? `ลบ ${del.staff.nickname}?` : `ลบประเภท ${del?.type?.name}?`

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {lead}
        <div className="relative ml-auto">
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

      <div className="space-y-5">
        {staffTypes.map((t) =>
          section(t.id, t.name, staff.filter((s) => s.active && s.typeId === t.id && match(s)), {
            facts: [`ประกันมือ ฿${baht(t.guarantee)}/วัน`, `ค่ารีเควส ฿${baht(t.requestFee)}/ครั้ง`],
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
        {section(INACTIVE, 'หมอนวดพักงานหรือเลิกจ้าง', staff.filter((s) => !s.active && match(s)), { empty: 'ไม่มีหมอที่พักงานหรือเลิกจ้าง', muted: true })}
      </div>

      {staffDlg && <StaffDialog staff={staffDlg.staff} typeId={staffDlg.typeId} onClose={() => setStaffDlg(null)} />}
      {typeDlg && <StaffTypeDialog type={typeDlg.type} onClose={() => setTypeDlg(null)} />}
      {del && <ConfirmDelete title={confirmTitle} onConfirm={() => (del.staff ? deleteStaff(del.staff.id) : deleteStaffType(del.type!.id))} onClose={() => setDel(null)} />}
    </div>
  )
}
