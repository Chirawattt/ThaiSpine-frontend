import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useState } from 'react'
import { useStore } from '../../mock/store'
import type { Staff } from '../../types'

export function AttendancePage() {
  const { staff, setStaff } = useStore()
  const [confirmEnd, setConfirmEnd] = useState<string | null>(null)
  const working = staff.filter((s) => s.working).sort((a, b) => a.queuePos! - b.queuePos!)
  const off = staff.filter((s) => !s.working)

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
      <h1 className="text-2xl font-semibold">เข้างานวันนี้</h1>
      <p className="mt-1 text-sm text-ink/60">ลำดับคิว = ลำดับที่กดเริ่มงาน เลื่อนขึ้นลงได้ หมอที่เริ่มงานแล้วได้ประกันมือเต็มวัน</p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-2 font-medium">ทำงานอยู่ ({working.length})</h2>
          <ol className="space-y-2">
            {working.map((s, i) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl border border-wood-100 bg-white px-3 py-2.5">
                <span className="grid size-8 place-items-center rounded-full bg-wood-800 font-semibold text-white">{s.queuePos}</span>
                <div className="flex-1">
                  <div className="font-medium">{s.nickname}</div>
                  <div className="text-xs text-ink/55">{s.type}</div>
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
                <div className="flex-1">
                  <div className="font-medium">{s.nickname}</div>
                  <div className="text-xs text-ink/55">{s.type}</div>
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
