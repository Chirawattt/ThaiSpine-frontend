import { Armchair, BedDouble, ChevronDown, ChevronUp, DoorOpen, Layers, MoreHorizontal, Pencil, Plus, Power, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { bedLive, kindName } from '@/lib/room'
import { useStore } from '@/mock/store'
import type { Bed, Floor, Room } from '@/types'
import { ConfirmDelete } from '../services/ConfirmDelete'
import { BedDialog } from './BedDialog'
import { FloorDialog } from './FloorDialog'
import { RoomDialog } from './RoomDialog'

const GRID = 'grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.5rem]'
const chip = 'rounded-full px-2.5 py-0.5 text-sm'

/** ตั้งค่า > ห้องนวด: ชั้น → ห้อง → เตียง/เก้าอี้ */
export function RoomsPage() {
  const { floors, rooms, beds, saveFloor, saveRoom, saveBed, deleteFloor, deleteRoom, deleteBed } = useStore()
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [dlg, setDlg] = useState<{ floor?: Floor; newFloor?: boolean; room?: Room; newRoomIn?: string; newRoom?: boolean; bed?: Bed; newBedIn?: string; newBed?: boolean } | null>(null)
  const [del, setDel] = useState<{ title: string; run: () => Promise<string | null> } | null>(null)
  const isOpen = (id: string) => open[id] ?? true
  const flip = (id: string) => setOpen((o) => ({ ...o, [id]: !isOpen(id) }))

  const toggle = async (label: string, active: boolean, saving: Promise<string | null>) => {
    const err = await saving
    return err ? toast.error(err) : toast.success(active ? `เปิดใช้งาน ${label} แล้ว` : `ปิดใช้งาน ${label} แล้ว`)
  }

  const menu = (label: string, items: ReactNode) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`เมนู ${label}`}><MoreHorizontal /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">{items}</DropdownMenuContent>
    </DropdownMenu>
  )
  const fold = (id: string, label: string) => (
    <Button variant="ghost" size="icon" aria-expanded={isOpen(id)} aria-label={`${isOpen(id) ? 'พับ' : 'กาง'} ${label}`} onClick={() => flip(id)}>
      {isOpen(id) ? <ChevronUp /> : <ChevronDown />}
    </Button>
  )

  const bedRow = (b: Bed) => {
    const live = bedLive(b, rooms, floors)
    return (
      <li key={b.id} className={`${GRID} border-t border-wood-100 px-4 py-2 ${live ? '' : 'text-ink/60'}`}>
        <span className="flex min-w-0 items-center gap-2 font-medium">
          {b.kind === 'chair' ? <Armchair className="size-4 shrink-0 text-ink/50" aria-hidden /> : <BedDouble className="size-4 shrink-0 text-ink/50" aria-hidden />}
          <span className="truncate">{b.name}</span><span className="shrink-0 text-sm font-normal text-ink/60 md:hidden"> · {b.code} · {kindName(b.kind)}</span>
        </span>
        <span className="hidden text-sm md:block">{b.code}</span>
        <span className="hidden text-sm md:block">{kindName(b.kind)}</span>
        <span className="hidden md:block">
          <span className={`${chip} ${b.active ? (live ? 'bg-leaf-100 text-leaf-600' : 'bg-honey-100 text-honey-600') : 'bg-wood-100 text-ink/70'}`}>{!b.active ? 'ปิดใช้งาน' : live ? 'ใช้งาน' : 'ห้อง/ชั้นปิดอยู่'}</span>
        </span>
        {menu(b.name, (
          <>
            <DropdownMenuItem onSelect={() => setDlg({ bed: b })}><Pencil /> แก้ไข</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => toggle(b.name, !b.active, saveBed({ ...b, active: !b.active }))}><Power /> {b.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setDel({ title: `ลบ ${b.name}?`, run: () => deleteBed(b.id) })}><Trash2 /> ลบ</DropdownMenuItem>
          </>
        ))}
      </li>
    )
  }

  const roomBlock = (r: Room) => {
    const list = beds.filter((b) => b.roomId === r.id)
    return (
      <div key={r.id} className={`border-t border-wood-200 ${r.active ? '' : 'bg-wood-50/40'}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
          <DoorOpen className="size-4 shrink-0" style={{ color: r.color || undefined }} aria-hidden />
          <h3 className={`font-semibold ${r.active ? '' : 'text-ink/60'}`}>{r.name}</h3>
          <span className={`${chip} bg-wood-100 text-wood-900`}>{r.code}</span>
          <span className="text-sm text-ink/60">{list.length} เตียง</span>
          {r.private && <span className={`${chip} border border-wood-200 bg-white text-ink/80`}>ส่วนตัว</span>}
          {!r.active && <span className={`${chip} bg-wood-100 text-ink/70`}>ปิดใช้งาน</span>}
          <span className="ml-auto flex items-center">
            {menu(r.name, (
              <>
                <DropdownMenuItem onSelect={() => setDlg({ newBedIn: r.id })}><Plus /> เพิ่มเตียงในห้องนี้</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDlg({ room: r })}><Pencil /> แก้ไขห้อง</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => toggle(r.name, !r.active, saveRoom({ ...r, active: !r.active }))}><Power /> {r.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDel({ title: `ลบห้อง ${r.name}?`, run: () => deleteRoom(r.id) })}><Trash2 /> ลบห้อง</DropdownMenuItem>
              </>
            ))}
            {fold(r.id, r.name)}
          </span>
        </div>
        {isOpen(r.id) &&
          (list.length ? (
            <>
              <div className={`${GRID} border-t border-wood-100 px-4 py-1.5 text-sm text-ink/70 max-md:hidden`} aria-hidden>
                <span>ชื่อเตียง</span><span>รหัสย่อ</span><span>ชนิด</span><span>สถานะ</span><span />
              </div>
              <ul>{list.map(bedRow)}</ul>
            </>
          ) : (
            <p className="border-t border-wood-100 px-4 py-2.5 text-sm text-ink/60">ยังไม่มีเตียงในห้องนี้</p>
          ))}
      </div>
    )
  }

  const floorBlock = (f: Floor) => {
    const list = rooms.filter((r) => r.floorId === f.id)
    return (
      <section key={f.id} aria-label={f.name} className={`overflow-hidden rounded-xl border bg-white shadow-sm ${f.active ? 'border-wood-200' : 'border-dashed border-wood-200'}`}>
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 ${f.active ? 'bg-wood-50' : 'bg-wood-50/50'}`}>
          <Layers className="size-5 shrink-0 text-wood-800" aria-hidden />
          <h2 className="text-lg font-semibold">{f.name}</h2>
          <span className={`${chip} bg-wood-100 text-wood-900`}>{list.length} ห้อง</span>
          {!f.active && <span className={`${chip} border border-wood-200 bg-white text-ink/70`}>ปิดใช้งาน</span>}
          <span className="ml-auto flex items-center">
            {menu(f.name, (
              <>
                <DropdownMenuItem onSelect={() => setDlg({ newRoomIn: f.id })}><Plus /> เพิ่มห้องในชั้นนี้</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDlg({ floor: f })}><Pencil /> แก้ไขชั้น</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => toggle(f.name, !f.active, saveFloor({ ...f, active: !f.active }))}><Power /> {f.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDel({ title: `ลบ ${f.name}?`, run: () => deleteFloor(f.id) })}><Trash2 /> ลบชั้น</DropdownMenuItem>
              </>
            ))}
            {fold(f.id, f.name)}
          </span>
        </div>
        {isOpen(f.id) && (list.length ? list.map(roomBlock) : <p className="border-t border-wood-100 px-4 py-3 text-sm text-ink/60">ยังไม่มีห้องในชั้นนี้</p>)}
      </section>
    )
  }

  return (
    <div className="h-full overflow-auto p-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="mr-auto text-2xl font-semibold">ห้องนวด</h1>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button><Plus /> สร้าง <ChevronDown /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={() => setDlg({ newBed: true })}><BedDouble /> เตียง</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDlg({ newRoom: true })}><DoorOpen /> ห้องนวด</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDlg({ newFloor: true })}><Layers /> ชั้น</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="space-y-5">
        {floors.length ? floors.map(floorBlock) : <p className="text-ink/70">ยังไม่มีชั้น กด “สร้าง › ชั้น” เพื่อเริ่มต้น</p>}
      </div>

      {dlg && (dlg.floor || dlg.newFloor) && <FloorDialog floor={dlg.floor} onClose={() => setDlg(null)} />}
      {dlg && (dlg.room || dlg.newRoom || dlg.newRoomIn) && <RoomDialog room={dlg.room} floorId={dlg.newRoomIn} onClose={() => setDlg(null)} />}
      {dlg && (dlg.bed || dlg.newBed || dlg.newBedIn) && <BedDialog bed={dlg.bed} roomId={dlg.newBedIn} onClose={() => setDlg(null)} />}
      {del && <ConfirmDelete title={del.title} onConfirm={del.run} onClose={() => setDel(null)} />}
    </div>
  )
}
