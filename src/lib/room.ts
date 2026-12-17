import type { Bed, Floor, Room } from '../types'

/** สีห้องให้เลือก (ว่าง = ไม่ใส่สี) */
export const roomColors: { hex: string; label: string }[] = [
  { hex: '#dc2626', label: 'แดง' },
  { hex: '#ea580c', label: 'ส้ม' },
  { hex: '#ca8a04', label: 'เหลือง' },
  { hex: '#16a34a', label: 'เขียว' },
  { hex: '#0891b2', label: 'ฟ้า' },
  { hex: '#2563eb', label: 'น้ำเงิน' },
  { hex: '#7c3aed', label: 'ม่วง' },
  { hex: '#db2777', label: 'ชมพู' },
]

export const kindName = (k: Bed['kind']) => (k === 'chair' ? 'เก้าอี้' : 'เตียง')

/** เตียงใช้งานได้จริงเมื่อ เตียง ห้อง และชั้น เปิดใช้งานครบ */
export function bedLive(b: Bed, rooms: Room[], floors: Floor[]) {
  const room = rooms.find((r) => r.id === b.roomId)
  return b.active && !!room?.active && !!floors.find((f) => f.id === room.floorId)?.active
}

/** "ห้อง A · ชั้น 1" */
export function placeOf(b: Bed | undefined, rooms: Room[], floors: Floor[]) {
  const room = rooms.find((r) => r.id === b?.roomId)
  const floor = floors.find((f) => f.id === room?.floorId)
  return [room?.name, floor?.name].filter(Boolean).join(' · ')
}
