import { useState, type SetStateAction } from 'react'
import { toast } from 'sonner'

/** ฉบับร่างของหน้าตั้งค่า: แก้ได้อิสระ กด "บันทึก" ค่อยส่งขึ้น server — ยังไม่แก้ (null) = ตามค่าที่บันทึกไว้ */
export function useDraft<T>(saved: T, save: (v: T) => Promise<string | null>) {
  const [edited, setEdited] = useState<T | null>(null)
  const draft = edited ?? saved
  const dirty = edited !== null && JSON.stringify(edited) !== JSON.stringify(saved)
  return {
    draft,
    setDraft: (next: SetStateAction<T>) => setEdited((e) => (typeof next === 'function' ? (next as (d: T) => T)(e ?? saved) : next)),
    dirty,
    save: async () => {
      const err = await save(draft)
      if (err) return void toast.error(err)
      // server อาจจัดรูปค่าใหม่ (ตัดช่องว่าง) จึงกลับไปยึดค่าที่บันทึกจริง
      setEdited(null)
      toast.success('บันทึกการตั้งค่าแล้ว')
    },
    reset: () => setEdited(null),
  }
}
