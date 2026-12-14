import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowRight, Package, ShoppingBag, Sparkles, TrendingUp, Users } from 'lucide-react';
import { AnalyticsApi, InventoryApi } from '../../api/client';
import { useCurrentShop } from '../../lib/hooks';
import { fmtDate, fmtMoney, titleCase } from '../../lib/utils';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, ProductThumb, SkeletonCards, SkeletonRows, StatCard, statusColor } from '../../components/ui';
import { CHART_COLORS, ChartCard, ShopGate } from '../../components/shared';

export default function OverviewPage() {
  return <ShopGate><OverviewInner /></ShopGate>;
}

function OverviewInner() {
  const { shop, shopId } = useCurrentShop();
  const overview = useQuery({ queryKey: ['overview', shopId], queryFn: () => AnalyticsApi.overview(shopId, 30), enabled: !!shopId });
  const lowStock = useQuery({ queryKey: ['inventory', shopId, 'low'], queryFn: () => InventoryApi.list(shopId, { status: 'low' }), enabled: !!shopId });
  const currency = shop?.currency || 'PKR';
  const d = overview.data;

  return (
    <div className="animate-fadeUp">
      <PageHeader
        title={`${shop?.name || 'Shop'} overview`}
        subtitle="Your store performance over the last 30 days."
        actions={
          <>
            <Link to="/app/ai-studio"><Button variant="outline"><Sparkles className="h-4 w-4 text-brand-600" /> AI Studio</Button></Link>
            <Link to="/app/products/new"><Button><Package className="h-4 w-4" /> Add product</Button></Link>
          </>
        }
      />
      {overview.isLoading ? (
        <div className="space-y-6"><SkeletonCards /><SkeletonRows n={4} /></div>
      ) : overview.error ? (
        <ErrorState error={overview.error} onRetry={() => overview.refetch()} />
      ) : d ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Revenue (30 days)" value={fmtMoney(d.revenue, currency)} icon={<TrendingUp className="h-5 w-5" />} hint={`Avg order ${fmtMoney(d.avg_order_value, currency)}`} />
            <StatCard label="Orders (30 days)" value={d.orders} icon={<ShoppingBag className="h-5 w-5" />} accent="bg-gradient-to-br from-indigo-500 to-blue-600" />
            <StatCard label="Customers" value={d.customers} icon={<Users className="h-5 w-5" />} accent="bg-gradient-to-br from-pink-500 to-rose-600" />
            <StatCard label="Products" value={d.products} icon={<Package className="h-5 w-5" />} hint={`${d.low_stock} low on stock`} accent="bg-gradient-to-br from-amber-500 to-orange-600" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <ChartCard title="Sales" subtitle="Daily revenue, last 30 days" className="xl:col-span-2">
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={d.sales_by_day} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v: string) => fmtDate(v).replace(/ \d{4}$/, '')} minTickGap={40} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)} />
                  <Tooltip formatter={(value: number, name: string) => [name === 'revenue' ? fmtMoney(value, currency) : value, titleCase(name)]} labelFormatter={(v) => fmtDate(String(v))} />
                  <Area type="monotone" dataKey="revenue" stroke="#7c3aed" strokeWidth={2.5} fill="url(#rev)" />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Orders by status" subtitle="Last 30 days">
              {d.status_breakdown.length === 0 ? (
                <EmptyState title="No orders yet" message="Orders will appear here once customers start buying." />
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={d.status_breakdown} dataKey="count" nameKey="status" innerRadius={55} outerRadius={85} paddingAngle={3}>
                        {d.status_breakdown.map((s, i) => <Cell key={s.status} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(value: number, name: string) => [value, titleCase(name)]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-2 space-y-1.5">
                    {d.status_breakdown.map((s, i) => (
                      <div key={s.status} className="flex items-center gap-2 text-sm">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="flex-1 capitalize">{s.status}</span>
                        <strong>{s.count}</strong>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </ChartCard>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <ChartCard title="Top products" subtitle="By units sold">
              {d.top_products.length === 0 ? (
                <EmptyState title="No sales yet" message="Your best sellers will show up here." />
              ) : (
                <div className="space-y-3">
                  {d.top_products.slice(0, 5).map((p) => (
                    <div key={p.product_id} className="flex items-center gap-3">
                      <ProductThumb url={p.image_url} title={p.title} className="h-11 w-11 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{p.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{p.units} sold</p>
                      </div>
                      <strong className="text-sm">{fmtMoney(p.revenue, currency)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </ChartCard>

            <ChartCard title="Recent orders" action={<Link to="/app/orders" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">View all <ArrowRight className="h-4 w-4" /></Link>}>
              {d.recent_orders.length === 0 ? (
                <EmptyState title="No orders yet" message="Share your store link to get your first order." />
              ) : (
                <div className="space-y-3">
                  {d.recent_orders.slice(0, 5).map((o) => (
                    <Link key={o.id} to={`/app/orders/${o.id}`} className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-slate-50 dark:hover:bg-slate-800">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{o.order_number} · {o.customer_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{fmtDate(o.created_at)}</p>
                      </div>
                      <Badge color={statusColor(o.status)}>{o.status}</Badge>
                      <strong className="text-sm">{fmtMoney(o.total, currency)}</strong>
                    </Link>
                  ))}
                </div>
              )}
            </ChartCard>

            <ChartCard title="Low stock alerts" action={<Link to="/app/inventory" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">Inventory <ArrowRight className="h-4 w-4" /></Link>}>
              {lowStock.isLoading ? <SkeletonRows n={3} /> : !lowStock.data || lowStock.data.length === 0 ? (
                <EmptyState title="Stock looks healthy" message="No products are below their low-stock threshold." />
              ) : (
                <div className="space-y-3">
                  {lowStock.data.slice(0, 6).map((item) => (
                    <div key={item.product_id} className="flex items-center gap-3">
                      <ProductThumb url={item.image_url} title={item.title} className="h-11 w-11 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{item.title}</p>
                        <p className="flex items-center gap-1 text-xs font-medium text-amber-600"><AlertTriangle className="h-3.5 w-3.5" /> {item.stock_quantity} left (threshold {item.low_stock_threshold})</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ChartCard>
          </div>

          <Card className="mt-6 overflow-hidden bg-gradient-to-r from-brand-600 to-indigo-600 p-6 text-white">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-extrabold"><Sparkles className="h-5 w-5" /> Grow with the AI Assistant</h3>
                <p className="mt-1 max-w-xl text-sm text-white/90">Get data-backed suggestions for your shop — missing SEO, draft products, low stock and more.</p>
              </div>
              <Link to="/app/ai-assistant"><Button className="bg-white text-brand-700 shadow-none hover:bg-brand-50">Open AI Assistant <ArrowRight className="h-4 w-4" /></Button></Link>
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}
