import { useCallback, useEffect, useRef } from 'react'
import { useBlocker, useLocation, useSearchParams } from 'react-router-dom'

/**
 * หน้าขายสองขั้น: เลือก → ชำระเงิน (?step=pay)
 * ready = ครบพอจะจ่าย · dirty = มีของที่จะหายถ้าออกจากหน้า
 */
export function useSaleSteps(ready: boolean, dirty: boolean) {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const saved = useRef(false)
  const setStep = useCallback(
    (pay: boolean, replace: boolean) =>
      setParams((p) => {
        const next = new URLSearchParams(p)
        if (pay) next.set('step', 'pay')
        else next.delete('step')
        return next
      }, { replace, state }),
    [setParams, state],
  )
  // รีโหลด/เปิดลิงก์ ?step=pay ตอนยังไม่ได้เลือก: ตัดทิ้ง ไม่งั้นแตะเลือกชิ้นแรกแล้วกระโดดไปหน้าจ่าย
  const stale = params.has('step') && !ready
  useEffect(() => {
    if (stale) setStep(false, true)
  }, [stale, setStep])
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !saved.current && nextLocation.pathname !== currentLocation.pathname)
  return {
    paying: params.get('step') === 'pay' && ready,
    toPay: () => setStep(true, false),
    blocker,
    /** ขายเสร็จแล้ว ออกจากหน้าได้โดยไม่ถาม */
    markSaved: () => { saved.current = true },
  }
}
