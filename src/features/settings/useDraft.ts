import { useState } from 'react'
import { toast } from 'sonner'

/** ฉบับร่างของหน้าตั้งค่า: แก้ได้อิสระ กด "บันทึก" ค่อยเขียนลง store */
export function useDraft<T>(saved: T, save: (v: T) => void) {
  const [draft, setDraft] = useState(saved)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  return {
    draft,
    setDraft,
    dirty,
    save: () => {
      save(draft)
      toast.success('บันทึกการตั้งค่าแล้ว')
    },
    reset: () => setDraft(saved),
  }
}
