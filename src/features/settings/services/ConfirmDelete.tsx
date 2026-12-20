import { useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/components/Modal'
import { Button } from '@/components/ui/button'

/** กล่องยืนยันลบ — onConfirm คืนข้อความเหตุผลถ้าลบไม่ได้ */
export function ConfirmDelete({ title, onConfirm, onClose }: { title: string; onConfirm: () => string | null | void | Promise<string | null>; onClose: () => void }) {
  const [error, setError] = useState('')
  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-3 px-5 py-4">
        {error ? <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p> : <p>ลบแล้วเอากลับไม่ได้</p>}
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>{error ? 'ปิด' : 'ยกเลิก'}</Button>
          {!error && (
            <Button
              variant="destructive"
              onClick={async () => {
                const err = await onConfirm()
                if (err) return setError(err)
                toast.success('ลบแล้ว')
                onClose()
              }}
            >
              ลบ
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
