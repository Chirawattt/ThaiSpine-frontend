import { CalendarDays } from 'lucide-react'
import { th } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { addDays, parseISO, thaiDateShort, toISODate, todayISO } from '@/lib/format'

export function RangePicker({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  const today = todayISO()
  const presets = [
    { label: 'วันนี้', from: today, to: today },
    { label: 'เมื่อวาน', from: addDays(today, -1), to: addDays(today, -1) },
    { label: '7 วันล่าสุด', from: addDays(today, -6), to: today },
    { label: 'เดือนนี้', from: `${today.slice(0, 8)}01`, to: today },
  ]
  const label = from === to ? thaiDateShort(from) : `${thaiDateShort(from)} – ${thaiDateShort(to)}`

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="font-medium" aria-label={`ช่วงวันที่ ${label} — เปลี่ยนช่วงวันที่`}>
          <CalendarDays className="text-wood-600" aria-hidden />
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex w-auto flex-row gap-0 p-0" align="start">
        <div className="flex flex-col gap-1 border-r border-wood-100 p-2">
          {presets.map((p) => (
            <Button key={p.label} variant={p.from === from && p.to === to ? 'secondary' : 'ghost'} className="justify-start" onClick={() => onChange(p.from, p.to)}>
              {p.label}
            </Button>
          ))}
        </div>
        <Calendar
          mode="range"
          locale={th}
          numberOfMonths={2}
          className="[--cell-size:--spacing(10)]"
          formatters={{ formatCaption: (m) => m.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) }}
          defaultMonth={parseISO(from)}
          selected={{ from: parseISO(from), to: parseISO(to) }}
          onSelect={(r) => r?.from && onChange(toISODate(r.from), toISODate(r.to ?? r.from))}
        />
      </PopoverContent>
    </Popover>
  )
}
