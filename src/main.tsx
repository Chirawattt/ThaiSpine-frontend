import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { Layout } from './app/Layout'
import { LoginPage } from './features/auth/LoginPage'
import { AttendancePage } from './features/attendance/AttendancePage'
import { BoardPage } from './features/board/BoardPage'
import { BookingPage } from './features/booking/BookingPage'
import { PaymentPage } from './features/payment/PaymentPage'
import { PackageSalePage } from './features/sale/PackageSalePage'
import { SalePage } from './features/sale/SalePage'
import { ReportsPage } from './features/reports/ReportsPage'
import { GeneralPage } from './features/settings/GeneralPage'
import { StorePage } from './features/settings/StorePage'
import { CatalogPage } from './features/settings/services/CatalogPage'
import { PackagesPage } from './features/settings/packages/PackagesPage'
import { PromotionsPage } from './features/settings/promotions/PromotionsPage'
import { StaffPage } from './features/settings/staff/StaffPage'
import { RoomsPage } from './features/settings/rooms/RoomsPage'
import { UsersPage } from './features/settings/users/UsersPage'
import { ChannelsPage } from './features/settings/channels/ChannelsPage'
import { ReceiptPage } from './features/settings/receipt/ReceiptPage'
import { CustomerSettingsPage } from './features/settings/customers/CustomerSettingsPage'
import { WagesPage } from './features/wages/WagesPage'
import { CashierPage } from './features/cashier/CashierPage'
import { CustomerDetailPage } from './features/customers/CustomerDetailPage'
import { CustomersPage } from './features/customers/CustomersPage'
import { HistoryPage } from './features/history/HistoryPage'
import './index.css'
import { salesEnabled } from './lib/features'
import { StoreProvider } from './mock/store'

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <BoardPage /> },
      { path: '/booking', element: <BookingPage /> },
      { path: '/payment/:id', element: <PaymentPage /> },
      ...(salesEnabled
        ? [
            { path: '/sale', element: <SalePage /> },
            { path: '/sale/package', element: <PackageSalePage /> },
          ]
        : []),
      { path: '/attendance', element: <AttendancePage /> },
      { path: '/history', element: <HistoryPage /> },
      { path: '/customers', element: <CustomersPage /> },
      { path: '/customers/:id', element: <CustomerDetailPage /> },
      { path: '/cashier', element: <CashierPage /> },
      { path: '/wages', element: <WagesPage /> },
      { path: '/reports', element: <ReportsPage /> },
      {
        path: '/settings',
        children: [
          { index: true, element: <Navigate to="general" replace /> },
          { path: 'general', element: <GeneralPage /> },
          { path: 'store', element: <StorePage /> },
          { path: 'services', element: <CatalogPage /> },
          ...(salesEnabled
            ? [
                { path: 'promotions', element: <PromotionsPage /> },
                { path: 'packages', element: <PackagesPage /> },
              ]
            : []),
          { path: 'staff', element: <StaffPage /> },
          { path: 'rooms', element: <RoomsPage /> },
          { path: 'customers', element: <CustomerSettingsPage /> },
          { path: 'receipt', element: <ReceiptPage /> },
          { path: 'channels', element: <ChannelsPage /> },
          { path: 'users', element: <UsersPage /> },
        ],
      },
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
