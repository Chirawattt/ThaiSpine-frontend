import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { th } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { addDays, parseISO, thaiDate, toISODate, todayISO } from '@/lib/format'

export function DateNav({ date, onChange, min }: { date: string; onChange: (date: string) => void; min?: string }) {
  const today = todayISO()
  const [open, setOpen] = useState(false)
  const rel = date === today ? 'วันนี้' : date === addDays(today, 1) ? 'พรุ่งนี้' : date === addDays(today, -1) ? 'เมื่อวาน' : null

  return (
    <div className="flex max-w-full flex-wrap items-center gap-1" role="group" aria-label="เลือกวันที่">
      <Button variant="ghost" size="icon" aria-label="วันก่อนหน้า" title="วันก่อนหน้า" disabled={!!min && date <= min} onClick={() => onChange(addDays(date, -1))}>
        <ChevronLeft />
      </Button>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" className="h-10 gap-2 px-2 text-sm font-medium sm:px-3 sm:text-base" aria-label={`วันที่ ${thaiDate(date)} — เปลี่ยนวันที่`}>
            <CalendarDays className="text-wood-600 max-sm:hidden" aria-hidden />
            {thaiDate(date)}
            {rel && <span className="rounded-full bg-wood-100 px-2 text-xs font-normal text-wood-800 max-sm:hidden">{rel}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            className="[--cell-size:--spacing(10)]"
            locale={th}
            // ปี พ.ศ. ในหัวปฏิทิน
            formatters={{ formatCaption: (m) => m.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) }}
            selected={parseISO(date)}
            disabled={min ? { before: parseISO(min) } : undefined}
            defaultMonth={parseISO(date)}
            onSelect={(d) => {
              if (d) onChange(toISODate(d))
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>

      <Button variant="ghost" size="icon" aria-label="วันถัดไป" title="วันถัดไป" onClick={() => onChange(addDays(date, 1))}>
        <ChevronRight />
      </Button>

      {date !== today && (
        <Button variant="link" className="h-10 px-2 text-wood-800" onClick={() => onChange(today)}>
          กลับวันนี้
        </Button>
      )}
    </div>
  )
}
