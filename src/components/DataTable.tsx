import { ArrowDown, ArrowUp, ArrowUpDown, Columns3 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ALL, type DataTableState } from '@/lib/table'

export function DataTable<R>({ table: t, rowKey, onRowClick, rowClassName, rowMark }: { table: DataTableState<R>; rowKey: (r: R) => string; onRowClick?: (r: R) => void; rowClassName?: (r: R) => string; /** คลาสสีของแถบหน้าแถว (เพื่อการกวาดตา — ความหมายต้องมีเป็นข้อความในคอลัมน์ด้วย) */ rowMark?: (r: R) => string }) {
  return (
    <div className="rounded-xl border border-wood-200 bg-white">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {t.shown.map((c) => {
              const active = t.sort.key === c.key
              const Icon = !active ? ArrowUpDown : t.sort.dir === 1 ? ArrowUp : ArrowDown
              return (
                <TableHead key={c.key} className={`${c.right ? 'text-right' : ''} ${rowMark ? 'first:pl-4' : ''}`} aria-sort={active ? (t.sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                  <button
                    className={`-mx-2 inline-flex min-h-9 items-center gap-1 rounded-md px-2 hover:bg-muted ${active ? 'font-semibold text-ink' : 'text-ink/55'}`}
                    onClick={() => t.sortBy(c.key)}
                  >
                    {c.label}
                    <Icon className={`size-3.5 ${active ? '' : 'opacity-40'}`} aria-hidden />
                  </button>
                </TableHead>
              )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {t.rows.map((r) => (
            <TableRow key={rowKey(r)} className={`h-12 ${onRowClick ? 'cursor-pointer' : ''} ${rowClassName?.(r) ?? ''}`} onClick={() => onRowClick?.(r)}>
              {t.shown.map((c, i) => (
                <TableCell key={c.key} className={`${c.className ?? ''} ${c.right ? 'text-right' : ''} ${rowMark ? 'first:relative first:pl-4' : ''}`}>
                  {rowMark && i === 0 && <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${rowMark(r)}`} />}
                  {c.cell(r)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function ColumnMenu<R>({ table: t }: { table: DataTableState<R> }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Columns3 /> คอลัมน์{t.hidden.length > 0 && <span className="text-ink/55">(ซ่อน {t.hidden.length})</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-96 w-52">
        <DropdownMenuLabel>แสดงคอลัมน์</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {t.columns.filter((c) => !c.fixed).map((c) => (
          <DropdownMenuCheckboxItem key={c.key} checked={!t.hidden.includes(c.key)} onCheckedChange={() => t.toggle(c.key)} onSelect={(e) => e.preventDefault()}>
            {c.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={value === ALL ? '' : 'border-wood-600 bg-wood-50 font-medium'}>
        <span className="text-ink/55">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>ทั้งหมด</SelectItem>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
