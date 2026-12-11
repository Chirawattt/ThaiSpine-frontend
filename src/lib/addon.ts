import type { Addon, ItemAddon, Service } from '../types'

/** addonId → optionId ที่เลือก (หนึ่งตัวเลือกต่อบริการเสริม) */
export type AddonSelection = Record<string, string>

/** บริการเสริมที่ขายพ่วงกับกลุ่มของบริการนี้ได้ (เปิดใช้งานเท่านั้น) */
export const addonsFor = (addons: Addon[], services: Service[], serviceId: string) => {
  const gid = services.find((s) => s.id === serviceId)?.groupId
  return addons.filter((a) => a.active && gid && a.groupIds.includes(gid))
}

/** เก็บชื่อ/ราคา/ค่ามือ ณ ตอนเลือก ลงรายการ */
export const toItemAddons = (list: Addon[], sel: AddonSelection): ItemAddon[] =>
  list.flatMap((a) => {
    const o = a.options.find((x) => x.id === sel[a.id])
    return o ? [{ id: `ia${a.id}${o.id}`, addonId: a.id, optionId: o.id, name: o.name === a.name ? a.name : `${a.name} ${o.name}`, price: o.price, commission: o.commission }] : []
  })
