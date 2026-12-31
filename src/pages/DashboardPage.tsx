import { motion } from 'framer-motion'
import { ArrowLeftRight, Coins, FileText, Gem, HandCoins, ScanBarcode, UserPlus, Wrench, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { BestSellers } from '../components/dashboard/BestSellers'
import { Card } from '../components/dashboard/bits'
import { StockDonut } from '../components/dashboard/Charts'
import { Hero } from '../components/dashboard/Hero'
import { Kpis } from '../components/dashboard/Kpis'
import { RatesCard } from '../components/dashboard/RatesCard'
import { RingShowcase } from '../components/dashboard/RingShowcase'
import { Transactions } from '../components/dashboard/Transactions'
import { useAlerts } from '../utils/alerts'

const ACTIONS: { to: string; text: string; icon: LucideIcon; adminOnly?: boolean }[] = [
  { to: '/pos', text: 'New sale', icon: ScanBarcode },
  { to: '/products?new=1', text: 'Add product', icon: Gem, adminOnly: true },
  { to: '/customers?new=1', text: 'Add customer', icon: UserPlus },
  { to: '/orders?status=READY_FOR_BILLING', text: 'Generate invoice', icon: FileText },
  { to: '/payments', text: 'Receive payment', icon: HandCoins },
  { to: '/repairs?new=1', text: 'Add repair', icon: Wrench },
  { to: '/metal-rates', text: 'Update gold rate', icon: Coins, adminOnly: true },
  { to: '/old-gold?new=1', text: 'Exchange old gold', icon: ArrowLeftRight },
]

export function DashboardPage() {
  const { isAdmin } = useAuth()
  return (
    <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } } }} className="space-y-3.5">
      <Hero />
      <Kpis />
      <div className="grid grid-cols-1 gap-3.5 pt-4 xl:grid-cols-12">
        <Transactions className="xl:col-span-12" />
        {isAdmin && <BestSellers className="xl:col-span-12" />}
        <QuickActions className={isAdmin ? 'xl:col-span-3' : 'xl:col-span-5'} />
        <RingShowcase className={isAdmin ? 'xl:col-span-5' : 'xl:col-span-7'} />
        {isAdmin && <StockDonut className="xl:col-span-4" />}
        <RatesCard className="xl:col-span-8" />
        <AlertsCard className="xl:col-span-4" />
      </div>
    </motion.div>
  )
}

function QuickActions({ className }: { className?: string }) {
  const { isAdmin } = useAuth()
  return (
    <Card title="Quick actions" className={className}>
      <ul className="grid flex-1 grid-cols-2 gap-2 px-4 pb-5">
        {ACTIONS.filter((a) => !a.adminOnly || isAdmin).map((a) => (
          <li key={a.text}>
            <Link to={a.to} className="group flex h-full min-h-20 flex-col justify-between gap-3 rounded-2xl bg-ivory/70 p-3.5 text-sm transition-colors duration-200 hover:bg-brand-solid hover:text-white">
              <a.icon className="h-5 w-5 text-gold transition-colors group-hover:text-gold-light" strokeWidth={1.5} aria-hidden="true" />
              {a.text}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function AlertsCard({ className }: { className?: string }) {
  const alerts = useAlerts()
  return (
    <Card title="Needs attention" note={alerts.length ? 'Stock, payments and workshop deadlines' : undefined} className={className}>
      {alerts.length === 0 ? (
        <p className="px-6 pb-6 text-sm text-ink-soft">All clear. Stock, payments and deadlines are up to date.</p>
      ) : (
        // Beside the rates it takes that card's height and scrolls inside it.
        <ul className="mb-3 max-h-[24rem] overflow-y-auto px-4 xl:h-0 xl:max-h-none xl:min-h-[19rem] xl:grow">
          {alerts.map((a) => (
            <li key={a.id}>
              <Link to={a.to} className="flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-gold-wash/60">
                <a.icon className={`mt-0.5 h-4 w-4 shrink-0 ${a.urgent ? 'text-ruby' : 'text-gold'}`} strokeWidth={1.7} aria-hidden="true" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate">{a.text}</span>
                  <span className={`text-xs ${a.urgent ? 'text-ruby' : 'text-ink-soft'}`}>
                    {a.note}
                    {a.demo && ' (sample data)'}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
