import {
  ArrowLeftRight,
  ChartColumn,
  Bell,
  Calculator,
  ClipboardList,
  Coins,
  CreditCard,
  Gem,
  LayoutDashboard,
  Package,
  PencilRuler,
  ScanBarcode,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  UserCog,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export interface NavLeaf {
  to: string
  text: string
  icon: LucideIcon
  adminOnly?: boolean
  /** Kept in this browser only: the backend has no API for it yet. */
  demo?: boolean
}
export interface NavGroup {
  id: string
  text: string
  items: NavLeaf[]
}

export const NAV: NavGroup[] = [
  {
    id: 'counter',
    text: 'Counter',
    items: [
      { to: '/', text: 'Dashboard', icon: LayoutDashboard },
      { to: '/pos', text: 'Point of sale', icon: ScanBarcode },
      { to: '/orders', text: 'Sales & orders', icon: ClipboardList },
      { to: '/payments', text: 'Payments', icon: CreditCard },
      { to: '/customers', text: 'Customers', icon: Users },
    ],
  },
  {
    id: 'collection',
    text: 'Collection',
    items: [
      { to: '/collections', text: 'Collections', icon: Sparkles },
      { to: '/products', text: 'Products', icon: Gem },
      { to: '/inventory', text: 'Inventory', icon: Package },
      { to: '/metal-rates', text: 'Gold & silver rates', icon: Coins },
      { to: '/billing/calculator', text: 'Quick estimate', icon: Calculator },
    ],
  },
  {
    id: 'atelier',
    text: 'Atelier',
    items: [
      { to: '/custom-orders', text: 'Custom jewellery', icon: PencilRuler, demo: true },
      { to: '/repairs', text: 'Repairs', icon: Wrench, demo: true },
      { to: '/old-gold', text: 'Old gold exchange', icon: ArrowLeftRight, demo: true },
    ],
  },
  {
    id: 'backoffice',
    text: 'Back office',
    items: [
      { to: '/purchases', text: 'Purchases', icon: ShoppingBag, demo: true },
      { to: '/suppliers', text: 'Suppliers', icon: Truck, demo: true },
      { to: '/expenses', text: 'Expenses', icon: Wallet, demo: true },
      { to: '/accounts', text: 'Accounts', icon: Scale, demo: true, adminOnly: true },
      { to: '/reports', text: 'Reports', icon: ChartColumn, adminOnly: true },
    ],
  },
  {
    id: 'admin',
    text: 'Administration',
    items: [
      { to: '/staff', text: 'Staff', icon: UserCog, adminOnly: true },
      { to: '/notifications', text: 'Notifications', icon: Bell, adminOnly: true },
      { to: '/audit-logs', text: 'Audit log', icon: ShieldCheck, adminOnly: true },
      { to: '/settings', text: 'Settings', icon: Settings },
    ],
  },
]
