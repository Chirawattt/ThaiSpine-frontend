import type { ReactNode } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** keep = แตะนอกหน้าต่างแล้วไม่ปิด (ปิดด้วยปุ่มหรือ Esc) */
export function Modal({ title, onClose, children, wide, keep }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; keep?: boolean }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        onInteractOutside={keep ? (e) => e.preventDefault() : undefined}
        className={`max-h-[92dvh] gap-0 overflow-y-auto rounded-2xl p-0 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'}`}
      >
        <DialogHeader className="border-b border-wood-100 px-5 py-3.5 pr-12">
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
