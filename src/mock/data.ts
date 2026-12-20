// ค่าตั้งต้นของหน้าจอก่อนโหลดจาก server และรายการคงที่ (ข้อมูลตัวอย่างอยู่ที่ backend: db/seed.sql)
import type { AppSettings, ReceiptSettings, Shop } from '../types'

// เลขออเดอร์ = YYMMDD ของวันใช้บริการ + ลำดับในวันนั้น
export const orderNoFor = (date: string, n: number) => `${date.slice(2).replaceAll('-', '')}-${String(n).padStart(3, '0')}`

export const cancelReasons = ['ลูกค้ายกเลิก', 'ลูกค้าเปลี่ยนเวลา', 'จองซ้ำ', 'หมอไม่ว่าง']
export const ageRanges = ['ต่ำกว่า 20', '20–29', '30–39', '40–49', '50 ขึ้นไป']

export const defaultSettings: AppSettings = { paymentTime: 'actual', boardView: 'staff', requireGender: false, requireAgencyRef: false, requireCardType: false }

// ข้อมูลตัวอย่าง ไม่ใช่ข้อมูลจริงของร้าน
export const defaultShop: Shop = {
  info: { code: '0001', name: 'Thai Spine', branch: 'สาขาหลัก', email: 'hello@example.com', phone: '0812345678', facebook: '', lineId: 'thaispine', address: '123 ถนนตัวอย่าง ตำบลตัวอย่าง อำเภอเมือง จังหวัดตัวอย่าง 10000' },
  hours: Array.from({ length: 7 }, () => ({ open: true, from: 10 * 60, to: 24 * 60 })),
}

export const defaultReceipt: ReceiptSettings = {
  nameTh: defaultShop.info.name, addressTh: defaultShop.info.address, nameEn: 'Thai Spine', addressEn: '123 Example Road, Example District, Example Province 10000',
  phone: defaultShop.info.phone, taxId: '', logo: '/logo-black.png', kind: 'receipt', lang: 'th', group: 'item', nameMode: 'nickname', customerInfo: 'name',
  packageMode: 'summary', voucherMode: 'summary', showPayments: true, showPosId: false, showNote: false, showSignature: false,
}
