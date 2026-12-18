import type { Blocker } from 'react-router-dom'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'

/** ต้องแสดงทั้งสองขั้น ไม่งั้นกดเมนูอื่นตอนอยู่ขั้นชำระเงินแล้วหน้าค้างเฉย ๆ */
export function LeaveDialog({ blocker }: { blocker: Blocker }) {
  if (blocker.state !== 'blocked') return null
  return (
    <Modal title="ทิ้งบิลขายนี้?" onClose={() => blocker.reset()}>
      <p className="px-5 py-4">ยังไม่ได้รับเงิน รายการที่เลือกไว้จะหายไป</p>
      <footer className="flex justify-end gap-2 border-t border-wood-100 px-5 py-3.5">
        <Button variant="outline" onClick={() => blocker.reset()}>ขายต่อ</Button>
        <Button variant="destructive" onClick={() => blocker.proceed()}>ทิ้งบิล</Button>
      </footer>
    </Modal>
  )
}
