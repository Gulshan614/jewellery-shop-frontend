import { lazy, useEffect, type ComponentType } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { RequireAuth, RequireRole } from './auth/guards'
import { Layout } from './components/Layout'
import { LoginPage } from './pages/LoginPage'

type Load = () => Promise<{ default: ComponentType }>
const pages: Load[] = []
/** Pages load on demand. A dropped connection gets one quiet retry; after that PageBoundary, in Layout, takes over. */
const page = (load: Load) => {
  pages.push(load)
  return lazy(() => load().catch(() => new Promise((done) => setTimeout(done, 700)).then(load)))
}

const AuditLogsPage = page(() => import('./pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })))
const BillCalculatorPage = page(() => import('./pages/BillCalculatorPage').then((m) => ({ default: m.BillCalculatorPage })))
const CustomerDetailPage = page(() => import('./pages/CustomerDetailPage').then((m) => ({ default: m.CustomerDetailPage })))
const CustomersPage = page(() => import('./pages/CustomersPage').then((m) => ({ default: m.CustomersPage })))
const DashboardPage = page(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const InventoryPage = page(() => import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })))
const InvoicePage = page(() => import('./pages/InvoicePage').then((m) => ({ default: m.InvoicePage })))
const MetalRatesPage = page(() => import('./pages/MetalRatesPage').then((m) => ({ default: m.MetalRatesPage })))
const NewOrderPage = page(() => import('./pages/NewOrderPage').then((m) => ({ default: m.NewOrderPage })))
const NotificationsPage = page(() => import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })))
const OrderDetailPage = page(() => import('./pages/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })))
const OrdersPage = page(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })))
const PaymentsPage = page(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })))
const ProductsPage = page(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })))
const StaffPage = page(() => import('./pages/StaffPage').then((m) => ({ default: m.StaffPage })))
const ReportsPage = page(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const PosPage = page(() => import('./pages/PosPage').then((m) => ({ default: m.PosPage })))
const CollectionsPage = page(() => import('./pages/CollectionsPage').then((m) => ({ default: m.CollectionsPage })))
const SettingsPage = page(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const AccountsPage = page(() => import('./pages/studio/AccountsPage').then((m) => ({ default: m.AccountsPage })))
const RepairsPage = page(() => import('./pages/studio/modules').then((m) => ({ default: m.RepairsPage })))
const CustomOrdersPage = page(() => import('./pages/studio/modules').then((m) => ({ default: m.CustomOrdersPage })))
const OldGoldPage = page(() => import('./pages/studio/modules').then((m) => ({ default: m.OldGoldPage })))
const SuppliersPage = page(() => import('./pages/studio/modules').then((m) => ({ default: m.SuppliersPage })))
const PurchasesPage = page(() => import('./pages/studio/modules').then((m) => ({ default: m.PurchasesPage })))
const ExpensesPage = page(() => import('./pages/studio/modules').then((m) => ({ default: m.ExpensesPage })))

/** Fetches the other pages once the first one has settled, so the menu answers at once. */
function useWarmPages(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return
    const t = window.setTimeout(() => pages.forEach((load) => load().catch(() => undefined)), 2500)
    return () => window.clearTimeout(t)
  }, [signedIn])
}

export function App() {
  useWarmPages(!!useAuth().session)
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
          <Route path="reports" element={<RequireRole role="ADMIN"><ReportsPage /></RequireRole>} />
          <Route path="staff" element={<RequireRole role="ADMIN"><StaffPage /></RequireRole>} />
          <Route
            path="notifications"
            element={<RequireRole role="ADMIN"><NotificationsPage /></RequireRole>}
          />
          <Route path="audit-logs" element={<RequireRole role="ADMIN"><AuditLogsPage /></RequireRole>} />
          <Route path="pos" element={<PosPage />} />
          <Route path="collections" element={<CollectionsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          {/* Demo modules: localStorage only until the backend has endpoints (stores/studio.ts). */}
          <Route path="custom-orders" element={<CustomOrdersPage />} />
          <Route path="repairs" element={<RepairsPage />} />
          <Route path="old-gold" element={<OldGoldPage />} />
          <Route path="purchases" element={<PurchasesPage />} />
          <Route path="suppliers" element={<SuppliersPage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="accounts" element={<RequireRole role="ADMIN"><AccountsPage /></RequireRole>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  )
}
