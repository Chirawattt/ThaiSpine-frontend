import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

// สระหน้า (เ แ โ ใ ไ) ต้องมีพยัญชนะตามมาด้วย ไม่งั้นอ่านไม่ออก เช่น แก้ว → แก
const initial = (name: string) => name.match(/^[เแโใไ]?./u)?.[0] ?? ''

// รูปหมอนวด + เลขคิวที่มุมล่างขวา; ยังไม่มีรูป → ตัวอักษรแรกของชื่อเล่น
export function StaffAvatar({ name, photo, queuePos, className }: { name: string; photo?: string; queuePos?: number | null; className?: string }) {
  return (
    <Avatar size="lg" className={className}>
      {photo && <AvatarImage src={photo} alt="" />}
      <AvatarFallback className="bg-wood-100 text-base font-semibold text-wood-800">{initial(name)}</AvatarFallback>
      {queuePos != null && (
        <AvatarBadge className="-right-1 -bottom-1 !size-5 text-[11px] font-semibold" title={`ลำดับคิว ${queuePos}`}>
          {queuePos}
        </AvatarBadge>
      )}
    </Avatar>
  )
}
