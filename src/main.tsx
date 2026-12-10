import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { Layout } from './app/Layout'
import { Placeholder } from './app/Placeholder'
import { AttendancePage } from './features/attendance/AttendancePage'
import { BoardPage } from './features/board/BoardPage'
import { CustomerDetailPage } from './features/customers/CustomerDetailPage'
import { CustomersPage } from './features/customers/CustomersPage'
import { HistoryPage } from './features/history/HistoryPage'
import './index.css'
import { StoreProvider } from './mock/store'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <BoardPage /> },
      { path: '/attendance', element: <AttendancePage /> },
      { path: '/history', element: <HistoryPage /> },
      { path: '/customers', element: <CustomersPage /> },
      { path: '/customers/:id', element: <CustomerDetailPage /> },
      { path: '/cashier', element: <Placeholder title="แคชเชียร์" plan={['เปิด/ปิดกะ นับเงิน ส่วนต่าง', 'เงินเข้า/ออกตามหมวดหมู่', 'ประวัติกะย้อนหลัง']} /> },
      { path: '/wages', element: <Placeholder title="ค่ามือ" plan={['ค่ามือค้างจ่ายรายคน', 'ประวัติรายวัน ประกันมือ รีเควส', 'เคลียร์ค่ามือเป็นรอบ พิมพ์ใบค่ามือ']} /> },
      { path: '/reports', element: <Placeholder title="รายงาน" plan={['รายรับตามวันใช้บริการ', 'เงินเข้าตามเวลาชำระ แยกช่องทาง', 'Export workbook']} /> },
      { path: '/settings', element: <Placeholder title="ตั้งค่า" plan={['ข้อมูลร้าน เวลาเปิดปิด', 'ห้อง/เตียง บริการ หมอนวด', 'ช่องทางจอง/รับเงิน ผู้ใช้และสิทธิ์']} /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <RouterProvider router={router} />
    </StoreProvider>
  </StrictMode>,
)
