import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { buildReceipt } from '@/lib/receipt'
import { useStore } from '@/mock/store'
import type { Order, ReceiptSettings } from '@/types'
import { Receipt } from '../settings/receipt/Receipt'

/** พิมพ์ใบเสร็จของออเดอร์: วางใน #print-root (index.css ซ่อนส่วนอื่น) แล้วเปิดหน้าต่างพิมพ์ทันที */
export function ReceiptPrint({ order, settings, onDone }: { order: Order; settings: ReceiptSettings; onDone: () => void }) {
  const { shop, services, customers, customerPackages, vouchers } = useStore()
  const m = buildReceipt(order, { services, customers, packages: customerPackages, vouchers, settings })

  // onDone เป็น arrow ใหม่ทุกรอบ — เก็บใน ref ไม่ให้ effect รันซ้ำแล้วเปิดหน้าต่างพิมพ์ซ้ำ
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })
  useEffect(() => {
    const end = () => done.current()
    window.addEventListener('afterprint', end, { once: true })
    return () => window.removeEventListener('afterprint', end)
  }, [])
  // dev StrictMode รัน effect สองรอบ — กันเปิดหน้าต่างพิมพ์ซ้ำ
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    // รอให้โลโก้โหลดเสร็จก่อน ไม่งั้นใบแรกอาจพิมพ์ออกมาไม่มีรูป
    const imgs = [...document.querySelectorAll<HTMLImageElement>('#print-root img')]
    void Promise.all(imgs.map((img) => img.decode().catch(() => {}))).then(() => window.print())
  }, [])

  return createPortal(<div id="print-root" className="hidden print:block"><Receipt m={m} s={settings} posId={shop.info.code} /></div>, document.body)
}
