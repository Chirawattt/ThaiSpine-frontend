import { ArrowDown, ArrowUp, CalendarDays, Clock } from 'lucide-react'
import { StaffAvatar } from '@/components/StaffAvatar'
import { Button } from '@/components/ui/button'
import { thaiDateLong, toISODate, todayISO } from '@/lib/format'
import { typeName, worksOn } from '@/lib/staff'
import { useEffect, useState } from 'react'
import { useStore } from '../../mock/store'
import type { Staff } from '../../types'

export function AttendancePage() {
  const { staff, staffTypes, setStaff } = useStore()
  const [confirmEnd, setConfirmEnd] = useState<string | null>(null)
  const working = staff.filter((s) => s.active && s.working).sort((a, b) => a.queuePos! - b.queuePos!)
  const today = todayISO()
  // พักงาน/เลิกจ้างไม่ขึ้นในรายการ (ปรับสถานะที่ ตั้งค่า › หมอนวด)
  const off = staff.filter((s) => s.active && !s.working)

  // ลำดับใน list = ลำดับคิวใหม่; คนที่ไม่อยู่ใน list = ยังไม่เข้างาน/เลิกงาน
  const apply = (list: Staff[]) => {
    const pos = new Map(list.map((s, i) => [s.id, i + 1]))
    setStaff(staff.map((s) => (pos.has(s.id) ? { ...s, working: true, queuePos: pos.get(s.id)! } : { ...s, working: false, queuePos: null })))
  }
  const start = (s: Staff) => apply([...working, s])
  const end = (s: Staff) => {
    apply(working.filter((w) => w.id !== s.id))
    setConfirmEnd(null)
  }
  const move = (i: number, dir: -1 | 1) => {
    const list = [...working]
    ;[list[i], list[i + dir]] = [list[i + dir], list[i]]
    apply(list)
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-2xl font-semibold">เข้างาน</h1>
        <DateClock />
      </div>
      <p className="mt-1 text-sm text-ink/60">ลำดับคิว = ลำดับที่กดเริ่มงาน เลื่อนขึ้นลงได้ หมอที่เริ่มงานแล้วได้ประกันมือเต็มวัน</p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-2 font-medium">ทำงานอยู่ ({working.length})</h2>
          <ol className="space-y-2">
            {working.map((s, i) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl border border-wood-100 bg-white px-3 py-2.5">
                <StaffAvatar name={s.nickname} photo={s.photo} queuePos={s.queuePos} />
                <div className="flex-1">
                  <div className="font-medium">{s.nickname}</div>
                  <div className="text-xs text-ink/55">{typeName(staffTypes, s)}</div>
                </div>
                <Button variant="ghost" size="icon" disabled={i === 0} aria-label={`เลื่อน ${s.nickname} ขึ้น`} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button variant="ghost" size="icon" disabled={i === working.length - 1} aria-label={`เลื่อน ${s.nickname} ลง`} onClick={() => move(i, 1)}><ArrowDown /></Button>
                {confirmEnd === s.id ? (
                  <>
                    <Button variant="outline" onClick={() => setConfirmEnd(null)}>ไม่</Button>
                    <Button variant="destructive" onClick={() => end(s)}>ยืนยันเลิกงาน</Button>
                  </>
                ) : (
                  <Button variant="outline" onClick={() => setConfirmEnd(s.id)}>เลิกงาน</Button>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="mb-2 font-medium">ยังไม่เข้างาน ({off.length})</h2>
          <ul className="space-y-2">
            {off.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl border border-dashed border-wood-200 px-3 py-2.5">
                <StaffAvatar name={s.nickname} photo={s.photo} className="opacity-70" />
                <div className="flex-1">
                  <div className="font-medium">{s.nickname}</div>
                  <div className="text-xs text-ink/55">{typeName(staffTypes, s)}{!worksOn(s, today) && ' · วันนี้ไม่ใช่วันทำงาน'}</div>
                </div>
                <Button onClick={() => start(s)}>เริ่มงาน</Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

// แยกจากหน้า: re-render ตามเวลาเฉพาะส่วนนี้ และวันที่เปลี่ยนเองเมื่อข้ามเที่ยงคืน
function DateClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 500)
    return () => clearInterval(timer)
  }, [])
  return (
    <>
      <p className="flex items-center gap-1.5 text-lg text-wood-800">
        <CalendarDays className="size-5 self-center text-wood-600" aria-hidden />
        {thaiDateLong(toISODate(now))}
      </p>
      <time dateTime={now.toISOString()} className="ml-auto flex items-center gap-2 self-center text-3xl font-semibold text-wood-800 tabular-nums">
        <Clock className="size-6 text-wood-600" aria-hidden />
        {now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </time>
    </>
  )
}
