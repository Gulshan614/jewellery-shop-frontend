import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth, RequireRole } from './auth/guards'
import { Layout } from './components/Layout'
import { Spinner } from './components/ui'
import { AuditLogsPage } from './pages/AuditLogsPage'
import { BillCalculatorPage } from './pages/BillCalculatorPage'
import { CustomerDetailPage } from './pages/CustomerDetailPage'
import { CustomersPage } from './pages/CustomersPage'
import { DashboardPage } from './pages/DashboardPage'
import { InventoryPage } from './pages/InventoryPage'
import { InvoicePage } from './pages/InvoicePage'
import { LoginPage } from './pages/LoginPage'
import { MetalRatesPage } from './pages/MetalRatesPage'
import { NewOrderPage } from './pages/NewOrderPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { OrderDetailPage } from './pages/OrderDetailPage'
import { OrdersPage } from './pages/OrdersPage'
import { PaymentsPage } from './pages/PaymentsPage'
import { ProductsPage } from './pages/ProductsPage'
import { StaffPage } from './pages/StaffPage'

// Reports pull in the charting library, so they load only when opened.
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="metal-rates" element={<MetalRatesPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:id" element={<CustomerDetailPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/new" element={<NewOrderPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="invoices/:id" element={<InvoicePage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="billing/calculator" element={<BillCalculatorPage />} />
          <Route path="reports" element={<RequireRole role="ADMIN"><Suspense fallback={<Spinner />}><ReportsPage /></Suspense></RequireRole>} />
          <Route path="staff" element={<RequireRole role="ADMIN"><StaffPage /></RequireRole>} />
          <Route
            path="notifications"
            element={<RequireRole role="ADMIN"><NotificationsPage /></RequireRole>}
          />
          <Route path="audit-logs" element={<RequireRole role="ADMIN"><AuditLogsPage /></RequireRole>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  )
}
