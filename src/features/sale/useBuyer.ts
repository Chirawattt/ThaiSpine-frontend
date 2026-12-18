import { useState } from 'react'
import { linkedCustomer } from '@/lib/customer'
import { useStore } from '@/mock/store'
import type { Customer } from '@/types'

/** ผู้ซื้อในหน้าขาย: เบอร์ตรง = ผูกให้เอง หรือเลือกจากรายชื่อที่ตรง */
export function useBuyer(initialId?: string) {
  const { customers } = useStore()
  const [customerId, setCustomerId] = useState(initialId)
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const linked = linkedCustomer(customers, phone, customerId)
  // ไม่เติมเบอร์ลงช่อง: เบอร์ซ้ำกันสองคนจะทำให้ผูกผิดคน
  const pick = (c: Customer) => { setCustomerId(c.id); setPhone(''); setName('') }
  const clear = () => { setCustomerId(undefined); setPhone('') }
  return { phone, setPhone, name, setName, linked, setCustomerId, pick, clear }
}
export type Buyer = ReturnType<typeof useBuyer>
