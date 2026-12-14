import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ExternalLink, Package, Search, ShoppingBag, Sparkles, Store, TrendingUp, Users } from 'lucide-react';
import { AdminApi } from '../../api/client';
import { useDebounced } from '../../lib/hooks';
import { errMsg, fmtDate, fmtDateTime, fmtMoney, titleCase } from '../../lib/utils';
import { toast } from '../../store/ui';
import {
  Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, SkeletonCards, SkeletonRows, StatCard,
} from '../../components/ui';
import { ChartCard } from '../../components/shared';

export function AdminOverviewPage() {
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: AdminApi.stats });
  const d = stats.data;

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Platform overview" subtitle="SellGenius AI across all merchants and shops." />
      {stats.isLoading ? <div className="space-y-6"><SkeletonCards /><SkeletonRows n={3} /></div>
        : stats.error ? <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
        : d ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard label="Total users" value={d.users} icon={<Users className="h-5 w-5" />} />
              <StatCard label="Shops" value={d.shops} icon={<Store className="h-5 w-5" />} accent="bg-gradient-to-br from-indigo-500 to-blue-600" />
              <StatCard label="Products" value={d.products} icon={<Package className="h-5 w-5" />} accent="bg-gradient-to-br from-pink-500 to-rose-600" />
              <StatCard label="Orders" value={d.orders} icon={<ShoppingBag className="h-5 w-5" />} accent="bg-gradient-to-br from-amber-500 to-orange-600" />
              <StatCard label="Platform revenue" value={fmtMoney(d.revenue)} icon={<TrendingUp className="h-5 w-5" />} accent="bg-gradient-to-br from-emerald-500 to-teal-600" />
              <StatCard label="AI generations" value={d.ai_generations} icon={<Sparkles className="h-5 w-5" />} accent="bg-gradient-to-br from-brand-500 to-purple-700" hint="Listings drafted with AI Studio" />
            </div>

            <div className="mt-6">
              <ChartCard title="Platform sales" subtitle="Daily revenue across all shops">
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={d.sales_by_day} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="prev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v: string) => fmtDate(v).replace(/ \d{4}$/, '')} minTickGap={40} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)} />
                    <Tooltip formatter={(value: number, name: string) => [name === 'revenue' ? fmtMoney(value) : value, titleCase(name)]} labelFormatter={(v) => fmtDate(String(v))} />
                    <Area type="monotone" dataKey="revenue" stroke="#7c3aed" strokeWidth={2.5} fill="url(#prev)" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <Card className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-extrabold">Recent shops</h3>
                  <Link to="/admin/shops" className="text-sm font-semibold text-brand-600 hover:underline">View all</Link>
                </div>
                {d.recent_shops.length === 0 ? <EmptyState title="No shops yet" /> : (
                  <div className="space-y-3">
                    {d.recent_shops.map((s) => (
                      <div key={s.id} className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 font-bold text-white">{s.name.slice(0, 1).toUpperCase()}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold">{s.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">/store/{s.slug} · {fmtDate(s.created_at)}</p>
                        </div>
                        <Badge color={s.is_active ? 'green' : 'rose'}>{s.is_active ? 'Active' : 'Suspended'}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
              <Card className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-extrabold">Recent users</h3>
                  <Link to="/admin/users" className="text-sm font-semibold text-brand-600 hover:underline">View all</Link>
                </div>
                {d.recent_users.length === 0 ? <EmptyState title="No users yet" /> : (
                  <div className="space-y-3">
                    {d.recent_users.map((u) => (
                      <div key={u.id} className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 font-bold text-white">{u.name.slice(0, 1).toUpperCase()}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold">{u.name}</p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{u.email} · {fmtDate(u.created_at)}</p>
                        </div>
                        <Badge color={u.role === 'platform_admin' ? 'violet' : u.role === 'merchant' ? 'blue' : 'slate'}>{u.role.replace('_', ' ')}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        ) : null}
    </div>
  );
}

function SearchBar({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <Card className="mb-5 p-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input className="pl-9" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </Card>
  );
}

export function AdminUsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const users = useQuery({ queryKey: ['admin-users', debounced], queryFn: () => AdminApi.users(debounced || undefined) });

  const toggle = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) => AdminApi.updateUser(id, is_active),
    onSuccess: (u) => { toast(`User ${u.is_active ? 'activated' : 'deactivated'}`); qc.invalidateQueries({ queryKey: ['admin-users'] }); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Users" subtitle="All platform accounts. Deactivated users cannot log in." />
      <SearchBar value={search} onChange={setSearch} placeholder="Search by name or email…" />
      {users.isLoading ? <SkeletonRows /> : users.error ? (
        <ErrorState error={users.error} onRetry={() => users.refetch()} />
      ) : (users.data || []).length === 0 ? (
        <Card><EmptyState title="No users found" /></Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
              <tr><th className="th">User</th><th className="th">Role</th><th className="th">Joined</th><th className="th">Status</th><th className="th text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(users.data || []).map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-sm font-bold text-white">{u.name.slice(0, 1).toUpperCase()}</span>
                      <div><p className="font-bold">{u.name}</p><p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p></div>
                    </div>
                  </td>
                  <td className="td"><Badge color={u.role === 'platform_admin' ? 'violet' : u.role === 'merchant' ? 'blue' : 'slate'}>{u.role.replace('_', ' ')}</Badge></td>
                  <td className="td">{fmtDate(u.created_at)}</td>
                  <td className="td"><Badge color={u.is_active ? 'green' : 'rose'}>{u.is_active ? 'Active' : 'Deactivated'}</Badge></td>
                  <td className="td text-right">
                    <Button size="sm" variant={u.is_active ? 'outline' : 'primary'} loading={toggle.isPending}
                      onClick={() => toggle.mutate({ id: u.id, is_active: !u.is_active })}>
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

export function AdminShopsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const shops = useQuery({ queryKey: ['admin-shops', debounced], queryFn: () => AdminApi.shops(debounced || undefined) });

  const toggle = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) => AdminApi.updateShop(id, is_active),
    onSuccess: (s) => { toast(`Shop "${s.name}" ${s.is_active ? 'activated' : 'suspended'}`); qc.invalidateQueries({ queryKey: ['admin-shops'] }); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Shops" subtitle="Every store on the platform. Suspended shops are hidden from customers." />
      <SearchBar value={search} onChange={setSearch} placeholder="Search by shop name or slug…" />
      {shops.isLoading ? <SkeletonRows /> : shops.error ? (
        <ErrorState error={shops.error} onRetry={() => shops.refetch()} />
      ) : (shops.data || []).length === 0 ? (
        <Card><EmptyState title="No shops found" /></Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
              <tr><th className="th">Shop</th><th className="th">Owner</th><th className="th">Products</th><th className="th">Orders</th><th className="th">Revenue</th><th className="th">Status</th><th className="th text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(shops.data || []).map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 text-sm font-bold text-white">{s.name.slice(0, 1).toUpperCase()}</span>
                      <div>
                        <p className="font-bold">{s.name}</p>
                        <a href={`/store/${s.slug}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">/store/{s.slug} <ExternalLink className="h-3 w-3" /></a>
                      </div>
                    </div>
                  </td>
                  <td className="td">{s.owner_name || '—'}</td>
                  <td className="td font-semibold">{s.products_count ?? 0}</td>
                  <td className="td font-semibold">{s.orders_count ?? 0}</td>
                  <td className="td font-bold">{fmtMoney(s.revenue ?? 0, s.currency)}</td>
                  <td className="td"><Badge color={s.is_active ? 'green' : 'rose'}>{s.is_active ? 'Active' : 'Suspended'}</Badge></td>
                  <td className="td text-right">
                    <Button size="sm" variant={s.is_active ? 'outline' : 'primary'} loading={toggle.isPending}
                      onClick={() => toggle.mutate({ id: s.id, is_active: !s.is_active })}>
                      {s.is_active ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

export function AdminActivityPage() {
  const activity = useQuery({ queryKey: ['admin-activity'], queryFn: AdminApi.activity });
  return (
    <div className="animate-fadeUp">
      <PageHeader title="Activity log" subtitle="Recent actions across the platform." />
      {activity.isLoading ? <SkeletonRows /> : activity.error ? (
        <ErrorState error={activity.error} onRetry={() => activity.refetch()} />
      ) : (activity.data || []).length === 0 ? (
        <Card><EmptyState title="No activity yet" message="Platform actions will be logged here." /></Card>
      ) : (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {(activity.data || []).map((a) => (
            <div key={a.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-sm font-bold text-white">{(a.user_name || '?').slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm"><strong>{a.user_name}</strong> <span className="text-slate-600 dark:text-slate-300">{a.action}</span></p>
                {a.detail && <p className="text-sm text-slate-500 dark:text-slate-400">{a.detail}</p>}
              </div>
              <span className="text-xs text-slate-400">{fmtDateTime(a.created_at)}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
