import { CalendarDays } from 'lucide-react'
import { th } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { parseISO, thaiDateShort, toISODate } from '@/lib/format'

/** ปุ่มเลือกช่วงวันที่ (ปฏิทิน 2 เดือน) — from/to เป็น YYYY-MM-DD */
export function DateRangeField({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="justify-start font-normal" aria-label={`ช่วงวันที่ ${thaiDateShort(from)} ถึง ${thaiDateShort(to)} — เปลี่ยน`}>
          <CalendarDays className="text-wood-600" aria-hidden />
          {thaiDateShort(from)} – {thaiDateShort(to)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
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
