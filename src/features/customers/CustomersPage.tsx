import { Cake, Download, Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ColumnMenu, DataTable, FilterSelect } from '@/components/DataTable'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Toggle } from '@/components/ui/toggle'
import { customerStats, fullName, genderLabel } from '@/lib/customer'
import { baht, hhmm, thaiDateShort, todayISO } from '@/lib/format'
import { ALL, downloadCsv, useDataTable, type Column } from '@/lib/table'
import { ageRanges, nationalities } from '@/mock/data'
import { useStore } from '@/mock/store'
import type { Customer, Gender } from '@/types'
import { CustomerDialog } from './CustomerDialog'

type Row = { c: Customer; s: ReturnType<typeof customerStats> }

const text = (v?: string) => v || '—'
const latestNote = (c: Customer) => c.notes.at(-1)?.text ?? ''
const lastVisit = (r: Row) => (r.s.last ? `${thaiDateShort(r.s.last.date)} ${hhmm(r.s.last.start)}` : '')

const columns: Column<Row>[] = [
  // ปุ่มให้กดด้วยคีย์บอร์ดได้; คลิกทั้งแถวก็เปิดเหมือนกัน
  { key: 'memberCode', label: 'รหัสสมาชิก', fixed: true, sort: (r) => r.c.memberCode, csv: (r) => r.c.memberCode, cell: (r) => <button className="font-medium hover:underline">#{r.c.memberCode}</button> },
  { key: 'nickname', label: 'ชื่อเล่น', className: 'font-medium', sort: (r) => r.c.nickname, csv: (r) => r.c.nickname, cell: (r) => r.c.nickname },
  { key: 'phone', label: 'เบอร์โทร', className: 'whitespace-nowrap', sort: (r) => r.c.phone ?? '', csv: (r) => r.c.phone ?? '', cell: (r) => text(r.c.phone) },
  { key: 'note', label: 'ความต้องการพิเศษล่าสุด', className: 'max-w-56 truncate', sort: (r) => latestNote(r.c), csv: (r) => latestNote(r.c), cell: (r) => <span title={latestNote(r.c)}>{text(latestNote(r.c))}</span> },
  { key: 'spent', label: 'ยอดซื้อรวม', csvLabel: 'ยอดซื้อรวม (บาท)', right: true, sort: (r) => r.s.spent, csv: (r) => r.s.spent / 100, cell: (r) => (r.s.spent ? `฿${baht(r.s.spent)}` : '—') },
  { key: 'visits', label: 'จำนวนครั้ง', right: true, sort: (r) => r.s.visits, csv: (r) => r.s.visits, cell: (r) => r.s.visits || '—' },
  { key: 'last', label: 'มาล่าสุด', className: 'whitespace-nowrap', sort: (r) => (r.s.last ? `${r.s.last.date} ${String(r.s.last.start).padStart(4, '0')}` : ''), csv: lastVisit, cell: (r) => lastVisit(r) || '—' },
  { key: 'name', label: 'ชื่อ-นามสกุล', sort: (r) => fullName(r.c), csv: (r) => fullName(r.c), cell: (r) => text(fullName(r.c)) },
  { key: 'gender', label: 'เพศ', sort: (r) => r.c.gender ?? '', csv: (r) => (r.c.gender ? genderLabel[r.c.gender] : ''), cell: (r) => text(r.c.gender && genderLabel[r.c.gender]) },
  { key: 'age', label: 'ช่วงอายุ', sort: (r) => ageRanges.indexOf(r.c.ageRange ?? ''), csv: (r) => r.c.ageRange ?? '', cell: (r) => text(r.c.ageRange) },
  { key: 'nationality', label: 'สัญชาติ', sort: (r) => r.c.nationality ?? '', csv: (r) => r.c.nationality ?? '', cell: (r) => text(r.c.nationality) },
  { key: 'birthday', label: 'วันเกิด', sort: (r) => r.c.birthday ?? '', csv: (r) => r.c.birthday ?? '', cell: (r) => (r.c.birthday ? thaiDateShort(r.c.birthday) : '—') },
  { key: 'occupation', label: 'อาชีพ', sort: (r) => r.c.occupation ?? '', csv: (r) => r.c.occupation ?? '', cell: (r) => text(r.c.occupation) },
  { key: 'email', label: 'อีเมล', sort: (r) => r.c.email ?? '', csv: (r) => r.c.email ?? '', cell: (r) => text(r.c.email) },
  { key: 'lineId', label: 'LINE ID', sort: (r) => r.c.lineId ?? '', csv: (r) => r.c.lineId ?? '', cell: (r) => text(r.c.lineId) },
  { key: 'createdAt', label: 'วันที่สร้าง', sort: (r) => r.c.createdAt, csv: (r) => r.c.createdAt, cell: (r) => thaiDateShort(r.c.createdAt) },
]

export function CustomersPage() {
  const { customers, orders } = useStore()
  const navigate = useNavigate()
  const today = todayISO()
  const [q, setQ] = useState('')
  const [gender, setGender] = useState(ALL)
  const [age, setAge] = useState(ALL)
  const [nation, setNation] = useState(ALL)
  const [birthMonth, setBirthMonth] = useState(false)
  const [creating, setCreating] = useState(false)

  const query = q.trim().toLowerCase()
  const digits = query.replace(/\D/g, '')
  const rows: Row[] = customers
    .filter((c) => gender === ALL || c.gender === gender)
    .filter((c) => age === ALL || c.ageRange === age)
    .filter((c) => nation === ALL || c.nationality === nation)
    .filter((c) => !birthMonth || c.birthday?.slice(5, 7) === today.slice(5, 7))
    .filter(
      (c) =>
        !query ||
        [c.nickname, fullName(c), c.memberCode].some((t) => t.toLowerCase().includes(query)) ||
        // เบอร์: ค้นด้วยตัวเลขอย่างเดียว พิมพ์มีขีดหรือไม่มีก็เจอ
        (digits.length >= 3 && (c.phone ?? '').replace(/\D/g, '').includes(digits)),
    )
    .map((c) => ({ c, s: customerStats(c, orders, today) }))
  const table = useDataTable(columns, rows, {
    storageKey: 'thaispine.customers.hidden',
    sortKey: 'last',
    dir: -1,
    tieKey: 'nickname',
    defaultHidden: ['gender', 'age', 'nationality', 'birthday', 'occupation', 'email', 'lineId', 'createdAt'],
  })

  const filtered = q !== '' || birthMonth || [gender, age, nation].some((v) => v !== ALL)
  const clear = () => {
    setQ('')
    setBirthMonth(false)
    ;[setGender, setAge, setNation].forEach((f) => f(ALL))
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-wood-200 bg-white px-5 py-2.5">
        <h1 className="text-xl font-semibold">
          ลูกค้า <span className="font-normal text-ink/55">({customers.length.toLocaleString('th-TH')} คน)</span>
        </h1>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`customers_${today}.csv`, table)}>
            <Download /> ดาวน์โหลด Excel
          </Button>
          <Button onClick={() => setCreating(true)}>
            <Plus /> สร้างลูกค้า
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-auto p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
            <Input className="pl-9" placeholder="ค้นหาชื่อ เบอร์ หรือรหัสสมาชิก" aria-label="ค้นหาลูกค้า" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <FilterSelect label="เพศ" value={gender} onChange={setGender} options={(Object.keys(genderLabel) as Gender[]).map((g) => [g, genderLabel[g]])} />
          <FilterSelect label="อายุ" value={age} onChange={setAge} options={ageRanges.map((a) => [a, a])} />
          <FilterSelect label="สัญชาติ" value={nation} onChange={setNation} options={nationalities.map((n) => [n, n])} />
          <Toggle variant="chip" pressed={birthMonth} onPressedChange={setBirthMonth}>
            <Cake /> เกิดเดือนนี้
          </Toggle>
          {filtered && (
            <Button variant="ghost" className="text-ink/60" onClick={clear}>
              <X /> ล้างตัวกรอง
            </Button>
          )}
          <div className="ml-auto">
            <ColumnMenu table={table} />
          </div>
        </div>

        <p className="mb-2 text-sm text-ink/60" aria-live="polite">
          {filtered ? `พบ ${rows.length} คน` : `ทั้งหมด ${rows.length} คน`}
        </p>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-wood-200 bg-white px-6 py-12 text-center">
            <p className="font-medium">ไม่พบลูกค้า</p>
            <p className="mt-1 text-sm text-ink/60">{filtered ? 'ลองล้างตัวกรอง หรือค้นด้วยคำอื่น' : 'ยังไม่มีลูกค้า กด "สร้างลูกค้า" เพื่อเพิ่มคนแรก'}</p>
          </div>
        ) : (
          <DataTable table={table} rowKey={(r) => r.c.id} onRowClick={(r) => navigate(`/customers/${r.c.id}`)} />
        )}
      </div>

      {creating && (
        <CustomerDialog
          onClose={() => setCreating(false)}
          onSaved={(id) =>
            toast.success('สร้างลูกค้าแล้ว', { action: { label: 'ดูรายละเอียด', onClick: () => navigate(`/customers/${id}`) } })
          }
        />
      )}
    </div>
  )
}
