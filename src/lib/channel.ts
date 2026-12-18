import type { PayMethod } from '../types'

export const banks = ['ธนาคารกสิกรไทย', 'ธนาคารไทยพาณิชย์', 'ธนาคารกรุงเทพ', 'ธนาคารกรุงไทย', 'ธนาคารกรุงศรีอยุธยา', 'ธนาคารทหารไทยธนชาต', 'ธนาคารออมสิน', 'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร', 'ธนาคารยูโอบี', 'ธนาคารซีไอเอ็มบี ไทย']

export const payKindLabel: Record<Exclude<PayMethod, 'cash'>, string> = { card: 'บัตรเครดิต', transfer: 'เงินโอน', ewallet: 'E-Wallet' }

export const MAX_LOGO = 300 * 1024

/** อ่านไฟล์รูปเป็น data URL — คืนข้อความผิดพลาดถ้าใช้ไม่ได้ */
export function readLogo(f: File): Promise<{ url: string } | { error: string }> {
  if (!f.type.startsWith('image/')) return Promise.resolve({ error: 'เลือกไฟล์รูปภาพเท่านั้น' })
  if (f.size > MAX_LOGO) return Promise.resolve({ error: 'รูปใหญ่เกิน 300 KB' })
  return new Promise((resolve) => {
    const rd = new FileReader()
    rd.onload = () => resolve({ url: String(rd.result) })
    rd.onerror = () => resolve({ error: 'อ่านไฟล์ไม่ได้' })
    rd.readAsDataURL(f)
  })
}
