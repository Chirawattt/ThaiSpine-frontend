import type { Staff, StaffType } from '../types'

export const weekdayLabels = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.']
export const allDays = [0, 1, 2, 3, 4, 5, 6]

/** วันในสัปดาห์ของวันที่ YYYY-MM-DD: 0 = จันทร์ … 6 = อาทิตย์ */
export const weekdayOf = (date: string) => (new Date(`${date}T00:00:00`).getDay() + 6) % 7

/** ทำบริการนี้ได้ไหม (ไม่ได้จำกัด = ได้ทุกบริการ) */
export const canDo = (s: Staff, serviceId: string) => !s.serviceIds || s.serviceIds.includes(serviceId)
/** อยู่ในตารางวันนั้นไหม: ยังทำงานอยู่ และวันนั้นเป็นวันทำงาน */
export const worksOn = (s: Staff, date: string) => s.active && s.workDays.includes(weekdayOf(date))

export const typeOf = (types: StaffType[], s: Staff) => types.find((t) => t.id === s.typeId)
export const typeName = (types: StaffType[], s: Staff) => typeOf(types, s)?.name ?? '—'
export const fullName = (s: Staff) => [s.firstName, s.lastName].filter(Boolean).join(' ')
