import { Check, ChevronDown, ChevronUp, Minus, MoreHorizontal, Pencil, Plus, Power, Search, ShieldCheck, Trash2, UserRound, Users, UserX, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { matchesUser, permissions, roleLabel, roles } from '@/lib/user'
import { useStore } from '@/mock/store'
import type { User } from '@/types'
import { Tabs } from '../SettingsShell'
import { ConfirmDelete } from '../services/ConfirmDelete'
import { UserDialog } from './UserDialog'

type Tab = 'users' | 'roles'

/** ตั้งค่า > สิทธิ์เข้าใช้ */
export function UsersPage() {
  const { users, currentUserId, saveUser, deleteUser } = useStore()
  const [tab, setTab] = useState<Tab>('users')
  const [query, setQuery] = useState('')
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const [dlg, setDlg] = useState<{ user?: User } | null>(null)
  const [del, setDel] = useState<User | null>(null)

  const toggle = async (u: User) => {
    const err = await saveUser({ ...u, active: !u.active })
    if (err) toast.error(err)
    else toast.success(u.active ? `พักงาน ${u.firstName} แล้ว` : `เปิดใช้งาน ${u.firstName} แล้ว`)
  }

  const row = (u: User) => (
    <li key={u.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-wood-100 px-3.5 py-2">
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-wood-100 text-wood-800">
        {u.photo ? <img src={u.photo} alt="" className="size-full object-cover" /> : <UserRound className="size-5" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{u.firstName} {u.lastName}{u.id === currentUserId && <span className="font-normal text-ink/60"> (คุณ)</span>}</span>
        <span className="block truncate text-sm text-ink/60">{u.userId} · {u.email} · {u.phone}</span>
      </span>
      {!u.active && <span className="shrink-0 rounded-full bg-wood-100 px-2.5 py-0.5 text-sm text-ink/70">{roleLabel[u.role]}</span>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`เมนู ${u.firstName}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={() => setDlg({ user: u })}><Pencil /> แก้ไข</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void toggle(u)}><Power /> {u.active ? 'พักงาน' : 'เปิดใช้งาน'}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDel(u)}><Trash2 /> ลบ</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )

  const found = users.filter((u) => matchesUser(u, query))
  const group = (id: string, title: string, Icon: LucideIcon, list: User[]) => (
    <section key={id} aria-label={title} className="overflow-hidden rounded-xl border border-wood-100 bg-white">
      <header className="flex items-center gap-3 bg-wood-50 px-4 py-2.5">
        <Icon className="size-5 shrink-0 text-wood-800" aria-hidden />
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="rounded-full bg-wood-100 px-2.5 py-0.5 text-sm text-ink/70">{list.length} คน</span>
        <Button variant="ghost" size="icon" className="ml-auto" aria-expanded={!shut[id]} aria-label={`${shut[id] ? 'กาง' : 'พับ'} ${title}`} onClick={() => setShut((s) => ({ ...s, [id]: !s[id] }))}>{shut[id] ? <ChevronDown /> : <ChevronUp />}</Button>
      </header>
      {!shut[id] && (list.length ? <ul className="space-y-2 p-3">{list.map(row)}</ul> : <p className="px-4 py-3 text-sm text-ink/60">{query.trim() ? 'ไม่พบคนที่ค้นหา' : 'ยังไม่มีผู้ใช้'}</p>)}
    </section>
  )

  const myRole = users.find((u) => u.id === currentUserId)?.role

  return (
    <div className="h-full overflow-auto p-5">
      <h1 className="mb-4 text-2xl font-semibold">สิทธิ์เข้าใช้</h1>
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Tabs className="" value={tab} onChange={setTab} tabs={[{ value: 'users', label: 'ผู้มีสิทธิ์', icon: Users }, { value: 'roles', label: 'ประเภทสิทธิ์', icon: ShieldCheck }]} />
        {tab === 'users' && (
          <>
            <div className="relative ml-auto w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
              <Input className="pl-9" type="search" aria-label="ค้นหาผู้ใช้" placeholder="ค้นหาชื่อ/อีเมล/เบอร์โทร" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <Button onClick={() => setDlg({})}><Plus /> สร้างผู้มีสิทธิ์เพิ่ม</Button>
          </>
        )}
      </header>

      <div className="space-y-4">
        {tab === 'users' ? (
          <>
            {roles.map((r) => group(r, roleLabel[r], UserRound, found.filter((u) => u.active && u.role === r)))}
            {group('off', 'พักงานหรือเลิกใช้งาน', UserX, found.filter((u) => !u.active))}
          </>
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-wood-100 bg-white">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="bg-wood-50 hover:bg-wood-50">
                    <TableHead className="h-auto w-[31%] px-2 py-4 text-sm font-semibold whitespace-normal sm:w-2/5 sm:px-5 sm:text-lg">ทำอะไรได้บ้าง</TableHead>
                    {roles.map((r) => (
                      <TableHead key={r} className={`h-auto px-1 py-4 text-center whitespace-normal sm:px-2 ${r === myRole ? 'bg-wood-100' : ''}`}>
                        <span className="block text-sm font-semibold sm:text-xl">{roleLabel[r]}</span>
                        <span className="block text-sm font-normal text-ink/60 sm:text-base">{users.filter((u) => u.active && u.role === r).length} คน{r === myRole && ' · คุณ'}</span>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {permissions.map((p) => (
                    <TableRow key={p.label}>
                      <TableHead scope="row" className="h-auto px-2 py-5 text-sm font-medium whitespace-normal sm:px-5 sm:text-lg">{p.label}</TableHead>
                      {roles.map((r) => (
                        <TableCell key={r} className={`px-1 py-5 text-center sm:px-2 ${r === myRole ? 'bg-wood-50' : ''}`}>
                          {p.roles.includes(r)
                            ? <span className="inline-grid size-8 place-items-center rounded-full bg-leaf-100 text-leaf-600 sm:size-11"><Check className="size-5 sm:size-6" aria-hidden /><span className="sr-only">ได้</span></span>
                            : <span className="inline-grid size-8 place-items-center text-ink/40 sm:size-11"><Minus className="size-5 sm:size-6" aria-hidden /><span className="sr-only">ไม่ได้</span></span>}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="text-base text-ink/70">ตารางนี้บอกว่าแต่ละสิทธิ์ทำอะไรได้ แต่ระบบยังไม่ปิดกั้นหน้าหรือปุ่มจริง</p>
          </>
        )}
      </div>

      {dlg && <UserDialog user={dlg.user} onClose={() => setDlg(null)} />}
      {del && <ConfirmDelete title={`ลบ ${del.firstName} ${del.lastName}?`} onConfirm={() => deleteUser(del.id)} onClose={() => setDel(null)} />}
    </div>
  )
}
