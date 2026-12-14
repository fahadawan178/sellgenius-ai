import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Bell, CheckCheck, Download, ExternalLink, Paintbrush, Plus, Save, ShieldCheck, ShoppingBag,
  Sparkles, Star, Trash2, TrendingUp, Upload, Users,
} from 'lucide-react';
import { AnalyticsApi, NotificationApi, ShopApi } from '../../api/client';
import type { Shop } from '../../api/types';
import { useCurrentShop } from '../../lib/hooks';
import { cn, downloadBlob, errMsg, fmtDate, fmtDateTime, fmtMoney, resolveUrl, slugify, titleCase } from '../../lib/utils';
import { toast } from '../../store/ui';
import {
  Badge, Button, Card, ConfirmModal, EmptyState, ErrorState, Field, Input, PageHeader,
  ProductThumb, Select, SkeletonCards, SkeletonRows, StatCard, Textarea,
} from '../../components/ui';
import { CHART_COLORS, ChartCard, ShopGate } from '../../components/shared';

/* ---------------- Analytics ---------------- */

export function AnalyticsPage() {
  return <ShopGate><AnalyticsInner /></ShopGate>;
}

function AnalyticsInner() {
  const { shop, shopId } = useCurrentShop();
  const [days, setDays] = useState(30);
  const data = useQuery({ queryKey: ['analytics', shopId, days], queryFn: () => AnalyticsApi.overview(shopId, days), enabled: !!shopId });
  const currency = shop?.currency || 'PKR';
  const d = data.data;

  const exportCsv = async () => {
    try { downloadBlob(await AnalyticsApi.exportCsv(shopId), `${shop?.slug || 'shop'}-analytics.csv`); toast('Analytics CSV downloaded'); }
    catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Analytics" subtitle="Understand what's selling and where to focus next."
        actions={
          <>
            <div className="flex rounded-xl border border-slate-300 p-1 dark:border-slate-700">
              {[7, 30, 90].map((n) => (
                <button key={n} onClick={() => setDays(n)} className={cn('rounded-lg px-3.5 py-1.5 text-sm font-semibold transition', days === n && 'bg-brand-600 text-white')}>{n} days</button>
              ))}
            </div>
            <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</Button>
          </>
        } />
      {data.isLoading ? <div className="space-y-6"><SkeletonCards /><SkeletonRows n={3} /></div>
        : data.error ? <ErrorState error={data.error} onRetry={() => data.refetch()} />
        : d ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label={`Revenue (${days}d)`} value={fmtMoney(d.revenue, currency)} icon={<TrendingUp className="h-5 w-5" />} />
              <StatCard label={`Orders (${days}d)`} value={d.orders} icon={<ShoppingBag className="h-5 w-5" />} accent="bg-gradient-to-br from-indigo-500 to-blue-600" />
              <StatCard label="Avg order value" value={fmtMoney(d.avg_order_value, currency)} icon={<Sparkles className="h-5 w-5" />} accent="bg-gradient-to-br from-pink-500 to-rose-600" />
              <StatCard label="Customers" value={d.customers} icon={<Users className="h-5 w-5" />} accent="bg-gradient-to-br from-amber-500 to-orange-600" hint={`${d.products} products · ${d.low_stock} low stock`} />
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <ChartCard title="Revenue over time" subtitle={`Daily revenue, last ${days} days`} className="xl:col-span-2">
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={d.sales_by_day} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="arev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v: string) => fmtDate(v).replace(/ \d{4}$/, '')} minTickGap={40} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)} />
                    <Tooltip formatter={(value: number, name: string) => [name === 'revenue' ? fmtMoney(value, currency) : value, titleCase(name)]} labelFormatter={(v) => fmtDate(String(v))} />
                    <Area type="monotone" dataKey="revenue" stroke="#7c3aed" strokeWidth={2.5} fill="url(#arev)" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Orders by status" subtitle={`Last ${days} days`}>
                {d.status_breakdown.length === 0 ? <EmptyState title="No orders in range" /> : (
                  <>
                    <ResponsiveContainer width="100%" height={210}>
                      <PieChart>
                        <Pie data={d.status_breakdown} dataKey="count" nameKey="status" innerRadius={58} outerRadius={88} paddingAngle={3}>
                          {d.status_breakdown.map((s, i) => <Cell key={s.status} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(value: number, name: string) => [value, titleCase(name)]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-2 space-y-1.5">
                      {d.status_breakdown.map((s, i) => (
                        <div key={s.status} className="flex items-center gap-2 text-sm">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                          <span className="flex-1 capitalize">{s.status}</span><strong>{s.count}</strong>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </ChartCard>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <ChartCard title="Sales by category" subtitle="Revenue per category" className="xl:col-span-2">
                {d.category_sales.length === 0 ? <EmptyState title="No category sales yet" message="Sales will be grouped by product category here." /> : (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={d.category_sales} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={55} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)} />
                      <Tooltip formatter={(value: number, name: string) => [name === 'revenue' ? fmtMoney(value, currency) : value, titleCase(name)]} />
                      <Bar dataKey="revenue" radius={[8, 8, 0, 0]}>
                        {d.category_sales.map((c, i) => <Cell key={c.category} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>

              <ChartCard title="Top products" subtitle="By units sold">
                {d.top_products.length === 0 ? <EmptyState title="No sales yet" /> : (
                  <div className="space-y-3">
                    {d.top_products.slice(0, 7).map((p, i) => (
                      <div key={p.product_id} className="flex items-center gap-3">
                        <span className="w-5 text-center font-black text-slate-300 dark:text-slate-600">{i + 1}</span>
                        <ProductThumb url={p.image_url} title={p.title} className="h-11 w-11 shrink-0 rounded-xl" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{p.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{p.units} units</p>
                        </div>
                        <strong className="text-sm">{fmtMoney(p.revenue, currency)}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </ChartCard>
            </div>
          </>
        ) : null}
    </div>
  );
}

/* ---------------- Notifications ---------------- */

export function NotificationsPage() {
  const qc = useQueryClient();
  const notifications = useQuery({ queryKey: ['notifications'], queryFn: NotificationApi.list });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['notifications'] });

  const read = useMutation({ mutationFn: (id: number) => NotificationApi.read(id), onSuccess: invalidate, onError: (e) => toast(errMsg(e), 'error') });
  const readAll = useMutation({
    mutationFn: () => NotificationApi.readAll(),
    onSuccess: () => { toast('All notifications marked as read'); invalidate(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const iconFor = (type: string) =>
    type.includes('order') ? <ShoppingBag className="h-5 w-5" />
      : type.includes('review') ? <Star className="h-5 w-5" />
        : type.includes('ai') ? <Sparkles className="h-5 w-5" />
          : <Bell className="h-5 w-5" />;

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Notifications" subtitle={notifications.data ? `${notifications.data.unread} unread` : 'Updates about your shops'}
        actions={<Button variant="outline" loading={readAll.isPending} onClick={() => readAll.mutate()}><CheckCheck className="h-4 w-4" /> Mark all read</Button>} />
      {notifications.isLoading ? <SkeletonRows /> : notifications.error ? (
        <ErrorState error={notifications.error} onRetry={() => notifications.refetch()} />
      ) : (notifications.data?.items || []).length === 0 ? (
        <Card><EmptyState title="No notifications" message="New orders, reviews and important updates will appear here." /></Card>
      ) : (
        <div className="space-y-3">
          {(notifications.data?.items || []).map((n) => (
            <Card key={n.id} className={cn('p-5', !n.is_read && 'border-brand-300 bg-brand-50/50 dark:border-brand-800 dark:bg-brand-950/20')}>
              <div className="flex items-start gap-4">
                <span className={cn('rounded-xl p-2.5', n.is_read ? 'bg-slate-100 text-slate-500 dark:bg-slate-800' : 'bg-gradient-to-br from-brand-500 to-indigo-600 text-white')}>{iconFor(n.type)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{n.title} {!n.is_read && <Badge color="violet">New</Badge>}</p>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{fmtDateTime(n.created_at)}</p>
                </div>
                {!n.is_read && <Button size="sm" variant="outline" loading={read.isPending} onClick={() => read.mutate(n.id)}>Mark read</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Shop Builder ---------------- */

export function ShopBuilderPage() {
  return <ShopGate><ShopBuilderInner /></ShopGate>;
}

function ShopBuilderInner() {
  const { shop, shopId, canEdit } = useCurrentShop();
  const qc = useQueryClient();
  const [form, setForm] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<'logo_url' | 'banner_url' | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!shop) return;
    setForm({
      name: shop.name || '', slug: shop.slug || '', category: shop.category || '',
      logo_url: shop.logo_url || '', banner_url: shop.banner_url || '',
      primary_color: shop.primary_color || '#7c3aed', accent_color: shop.accent_color || '#db2777',
      announcement: shop.announcement || '', about: shop.about || '',
      contact_email: shop.contact_email || '', contact_phone: shop.contact_phone || '', address: shop.address || '',
      shipping_info: shop.shipping_info || '', returns_info: shop.returns_info || '',
      currency: shop.currency || 'PKR',
      shipping_fee: String(shop.shipping_fee ?? 0),
      free_shipping_threshold: shop.free_shipping_threshold != null ? String(shop.free_shipping_threshold) : '',
      express_shipping_fee: String(shop.express_shipping_fee ?? 0),
      tax_percent: String(shop.tax_percent ?? 0),
      brand_tone: shop.brand_tone || 'professional', brand_audience: shop.brand_audience || '',
    });
  }, [shop?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => {
      const body: Partial<Shop> = {
        name: form.name.trim(), slug: form.slug.trim() || slugify(form.name), category: form.category,
        logo_url: form.logo_url || undefined, banner_url: form.banner_url || undefined,
        primary_color: form.primary_color, accent_color: form.accent_color,
        announcement: form.announcement, about: form.about,
        contact_email: form.contact_email, contact_phone: form.contact_phone, address: form.address,
        shipping_info: form.shipping_info, returns_info: form.returns_info,
        currency: form.currency,
        shipping_fee: Number(form.shipping_fee) || 0,
        free_shipping_threshold: form.free_shipping_threshold ? Number(form.free_shipping_threshold) : null,
        express_shipping_fee: Number(form.express_shipping_fee) || 0,
        tax_percent: Number(form.tax_percent) || 0,
        brand_tone: form.brand_tone, brand_audience: form.brand_audience,
      };
      return ShopApi.update(shopId, body);
    },
    onSuccess: () => {
      toast('Shop settings saved — your storefront is updated');
      qc.invalidateQueries({ queryKey: ['shops', 'mine'] });
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const upload = async (field: 'logo_url' | 'banner_url', file: File) => {
    setUploading(field);
    try {
      const res = await ShopApi.uploadImage(shopId, file);
      set(field, res.url);
      toast('Image uploaded — remember to save');
    } catch (e) { toast(errMsg(e), 'error'); }
    finally { setUploading(null); }
  };

  const primary = form.primary_color || '#7c3aed';
  const accent = form.accent_color || '#db2777';

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Shop Builder" subtitle="Brand your storefront, set shipping and policies, and preview changes live."
        actions={shop ? <a href={`/store/${shop.slug}`} target="_blank" rel="noreferrer"><Button variant="outline">View store <ExternalLink className="h-4 w-4" /></Button></a> : undefined} />
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">Shop identity</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Shop name *"><Input value={form.name || ''} onChange={(e) => set('name', e.target.value)} required disabled={!canEdit} /></Field>
              <Field label="Store URL slug" hint={`Storefront: /store/${form.slug || 'your-shop'}`}>
                <Input value={form.slug || ''} onChange={(e) => set('slug', slugify(e.target.value))} disabled={!canEdit} />
              </Field>
            </div>
            <Field label="Category">
              <Select value={form.category || ''} onChange={(e) => set('category', e.target.value)} disabled={!canEdit}>
                {['Fashion', 'Electronics', 'Beauty', 'Home & Living', 'Food & Grocery', 'Sports', 'Books', 'Other'].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Logo URL">
                <div className="flex gap-2">
                  <Input value={form.logo_url || ''} onChange={(e) => set('logo_url', e.target.value)} placeholder="/demo/logo-urbankart.svg" disabled={!canEdit} />
                  <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload('logo_url', f); e.target.value = ''; }} />
                  <Button type="button" variant="outline" loading={uploading === 'logo_url'} disabled={!canEdit} onClick={() => logoRef.current?.click()} aria-label="Upload logo"><Upload className="h-4 w-4" /></Button>
                </div>
              </Field>
              <Field label="Banner URL">
                <div className="flex gap-2">
                  <Input value={form.banner_url || ''} onChange={(e) => set('banner_url', e.target.value)} placeholder="/demo/hero-fashion.svg" disabled={!canEdit} />
                  <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload('banner_url', f); e.target.value = ''; }} />
                  <Button type="button" variant="outline" loading={uploading === 'banner_url'} disabled={!canEdit} onClick={() => bannerRef.current?.click()} aria-label="Upload banner"><Upload className="h-4 w-4" /></Button>
                </div>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Primary colour">
                <div className="flex items-center gap-2">
                  <input type="color" value={primary} onChange={(e) => set('primary_color', e.target.value)} disabled={!canEdit} className="h-11 w-14 cursor-pointer rounded-xl border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900" />
                  <Input value={form.primary_color || ''} onChange={(e) => set('primary_color', e.target.value)} disabled={!canEdit} />
                </div>
              </Field>
              <Field label="Accent colour">
                <div className="flex items-center gap-2">
                  <input type="color" value={accent} onChange={(e) => set('accent_color', e.target.value)} disabled={!canEdit} className="h-11 w-14 cursor-pointer rounded-xl border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900" />
                  <Input value={form.accent_color || ''} onChange={(e) => set('accent_color', e.target.value)} disabled={!canEdit} />
                </div>
              </Field>
            </div>
            <Field label="Announcement bar" hint="Shown at the very top of your storefront.">
              <Input value={form.announcement || ''} onChange={(e) => set('announcement', e.target.value)} placeholder="Free delivery on orders over Rs 3,000!" disabled={!canEdit} />
            </Field>
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">About &amp; contact</h3>
            <Field label="About your shop"><Textarea rows={4} value={form.about || ''} onChange={(e) => set('about', e.target.value)} placeholder="Tell customers your story…" disabled={!canEdit} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Contact email"><Input type="email" value={form.contact_email || ''} onChange={(e) => set('contact_email', e.target.value)} disabled={!canEdit} /></Field>
              <Field label="Contact phone / WhatsApp"><Input value={form.contact_phone || ''} onChange={(e) => set('contact_phone', e.target.value)} placeholder="+92 3xx xxxxxxx" disabled={!canEdit} /></Field>
            </div>
            <Field label="Shop address"><Input value={form.address || ''} onChange={(e) => set('address', e.target.value)} disabled={!canEdit} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Shipping info"><Textarea rows={3} value={form.shipping_info || ''} onChange={(e) => set('shipping_info', e.target.value)} placeholder="Delivery times, areas you serve…" disabled={!canEdit} /></Field>
              <Field label="Returns policy"><Textarea rows={3} value={form.returns_info || ''} onChange={(e) => set('returns_info', e.target.value)} placeholder="Exchange/return window and conditions…" disabled={!canEdit} /></Field>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">Currency, shipping &amp; tax</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Currency">
                <Select value={form.currency || 'PKR'} onChange={(e) => set('currency', e.target.value)} disabled={!canEdit}>
                  <option value="PKR">PKR (Rs)</option><option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option><option value="GBP">GBP (£)</option><option value="AED">AED</option>
                </Select>
              </Field>
              <Field label="Standard shipping fee"><Input type="number" min={0} step="any" value={form.shipping_fee || ''} onChange={(e) => set('shipping_fee', e.target.value)} disabled={!canEdit} /></Field>
              <Field label="Express shipping fee"><Input type="number" min={0} step="any" value={form.express_shipping_fee || ''} onChange={(e) => set('express_shipping_fee', e.target.value)} disabled={!canEdit} /></Field>
              <Field label="Free shipping over" hint="Leave empty to disable."><Input type="number" min={0} step="any" value={form.free_shipping_threshold || ''} onChange={(e) => set('free_shipping_threshold', e.target.value)} placeholder="e.g. 3000" disabled={!canEdit} /></Field>
              <Field label="Tax percent (%)"><Input type="number" min={0} step="any" value={form.tax_percent || ''} onChange={(e) => set('tax_percent', e.target.value)} disabled={!canEdit} /></Field>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="flex items-center gap-2 font-extrabold"><Sparkles className="h-5 w-5 text-brand-600" /> AI brand voice</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">Used as defaults in the AI Content Studio and Bulk Generator.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Brand tone">
                <Select value={form.brand_tone || 'professional'} onChange={(e) => set('brand_tone', e.target.value)} disabled={!canEdit}>
                  <option value="professional">Professional</option><option value="playful">Playful</option>
                  <option value="luxe">Luxe</option><option value="friendly">Friendly</option>
                </Select>
              </Field>
              <Field label="Brand audience"><Input value={form.brand_audience || ''} onChange={(e) => set('brand_audience', e.target.value)} placeholder="e.g. Young fashion lovers in Pakistan" disabled={!canEdit} /></Field>
            </div>
          </Card>

          {canEdit && <Button type="submit" size="lg" loading={save.isPending}><Save className="h-5 w-5" /> Save shop settings</Button>}
        </div>

        {/* Live preview */}
        <div className="xl:sticky xl:top-24">
          <p className="mb-3 flex items-center gap-2 text-sm font-bold"><Paintbrush className="h-4 w-4 text-brand-600" /> Live storefront preview</p>
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700">
            {form.announcement && (
              <div className="px-4 py-2 text-center text-xs font-bold text-white" style={{ background: `linear-gradient(90deg, ${primary}, ${accent})` }}>{form.announcement}</div>
            )}
            <div className="flex items-center justify-between px-4 py-3">
              {form.logo_url ? <img src={resolveUrl(form.logo_url)} alt="" className="h-9 max-w-[150px] object-contain" />
                : <span className="font-extrabold" style={{ color: primary }}>{form.name || 'Your Shop'}</span>}
              <span className="rounded-full px-3 py-1.5 text-xs font-bold text-white" style={{ background: primary }}>Cart (0)</span>
            </div>
            {form.banner_url
              ? <img src={resolveUrl(form.banner_url)} alt="" className="aspect-[16/7] w-full object-cover" />
              : <div className="flex aspect-[16/7] items-center justify-center px-6 text-center text-white" style={{ background: `linear-gradient(120deg, ${primary}, ${accent})` }}>
                  <div><p className="text-xl font-black">{form.name || 'Your Shop'}</p><p className="mt-1 text-sm text-white/85">{form.category || 'Welcome to our store'}</p></div>
                </div>}
            <div className="p-4">
              <div className="flex gap-2">
                {['All', 'New in', 'Best sellers'].map((chip, i) => (
                  <span key={chip} className="rounded-full px-3 py-1 text-xs font-bold" style={i === 0 ? { background: primary, color: '#fff' } : { background: '#f1f5f9', color: '#475569' }}>{chip}</span>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[1, 2].map((n) => (
                  <div key={n} className="overflow-hidden rounded-2xl border border-slate-100">
                    <div className="flex h-24 items-center justify-center text-2xl font-black text-white" style={{ background: `linear-gradient(135deg, ${primary}cc, ${accent}cc)` }}>{(form.name || 'S').slice(0, 1)}</div>
                    <div className="p-3">
                      <p className="text-sm font-bold">Sample product</p>
                      <p className="text-sm font-extrabold" style={{ color: primary }}>{fmtMoney(1999, form.currency || 'PKR')}</p>
                      <span className="mt-2 block rounded-lg py-1.5 text-center text-xs font-bold text-white" style={{ background: accent }}>Add to cart</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-center text-xs text-slate-400">/store/{form.slug || 'your-shop'}</p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ---------------- Team & Roles ---------------- */

export function TeamPage() {
  return <ShopGate><TeamInner /></ShopGate>;
}

function TeamInner() {
  const { shop, shopId, isOwner } = useCurrentShop();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('staff');
  const [confirmRemove, setConfirmRemove] = useState<{ id: number; name: string } | null>(null);

  const members = useQuery({ queryKey: ['members', shopId], queryFn: () => ShopApi.members(shopId), enabled: !!shopId });
  const audit = useQuery({ queryKey: ['audit', shopId], queryFn: () => ShopApi.audit(shopId), enabled: !!shopId });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['members', shopId] });

  const add = useMutation({
    mutationFn: () => ShopApi.addMember(shopId, email.trim(), role),
    onSuccess: () => { toast('Team member added'); setEmail(''); invalidate(); },
    onError: (e) => toast(errMsg(e, 'Could not add member. They may need a SellGenius account first.'), 'error'),
  });
  const remove = useMutation({
    mutationFn: (memberId: number) => ShopApi.removeMember(shopId, memberId),
    onSuccess: () => { toast('Member removed'); setConfirmRemove(null); invalidate(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const roleBadge = (r: string) => r === 'owner' ? 'violet' : r === 'manager' ? 'blue' : 'slate';

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Team & Roles" subtitle={`Who can access ${shop?.name || 'this shop'} and what they can do.`} />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="p-6">
            <h3 className="mb-4 font-extrabold">Members</h3>
            {members.isLoading ? <SkeletonRows n={3} /> : members.error ? (
              <ErrorState error={members.error} onRetry={() => members.refetch()} />
            ) : (members.data || []).length === 0 ? (
              <EmptyState title="No members" message="Team members will appear here." />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(members.data || []).map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center gap-3 py-3.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 font-bold text-white">{m.name.slice(0, 1).toUpperCase()}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{m.name}</p>
                      <p className="truncate text-sm text-slate-500 dark:text-slate-400">{m.email}</p>
                    </div>
                    <Badge color={roleBadge(m.role) as 'violet' | 'blue' | 'slate'}>{m.role}</Badge>
                    {isOwner && m.role !== 'owner' && (
                      <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setConfirmRemove({ id: m.id, name: m.name })} aria-label={`Remove ${m.name}`}><Trash2 className="h-4 w-4" /></Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {isOwner ? (
            <Card className="p-6">
              <h3 className="mb-1 font-extrabold">Add a team member</h3>
              <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">They must already have a SellGenius AI account with this email.</p>
              <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="flex flex-wrap gap-3">
                <Input className="min-w-[220px] flex-1" type="email" placeholder="teammate@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <Select className="w-auto" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
                  <option value="manager">Manager</option>
                  <option value="staff">Staff</option>
                </Select>
                <Button type="submit" loading={add.isPending}><Plus className="h-4 w-4" /> Add member</Button>
              </form>
            </Card>
          ) : (
            <Card className="p-6 text-sm text-slate-600 dark:text-slate-300">
              Only the shop owner can add or remove team members.
            </Card>
          )}

          <Card className="p-6">
            <h3 className="mb-4 flex items-center gap-2 font-extrabold"><ShieldCheck className="h-5 w-5 text-brand-600" /> What each role can do</h3>
            <div className="grid gap-4 sm:grid-cols-3 text-sm">
              {[
                ['Owner', 'Everything — including team management and shop settings.'],
                ['Manager', 'Products, inventory, orders, customers, coupons, reviews, AI tools, analytics and settings. Cannot manage the team.'],
                ['Staff', 'View shop data and update order status only.'],
              ].map(([r, d]) => (
                <div key={r} className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <Badge color={roleBadge(r.toLowerCase()) as 'violet' | 'blue' | 'slate'}>{r}</Badge>
                  <p className="mt-2 leading-relaxed text-slate-600 dark:text-slate-300">{d}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card className="p-5">
          <h3 className="mb-4 font-extrabold">Recent activity</h3>
          {audit.isLoading ? <SkeletonRows n={4} /> : (audit.data || []).length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Shop activity will be logged here.</p>
          ) : (
            <div className="space-y-4">
              {(audit.data || []).slice(0, 15).map((a) => (
                <div key={a.id} className="text-sm">
                  <p><strong>{a.user_name}</strong> <span className="text-slate-600 dark:text-slate-300">{a.action}</span></p>
                  {a.detail && <p className="text-slate-500 dark:text-slate-400">{a.detail}</p>}
                  <p className="text-xs text-slate-400">{fmtDateTime(a.created_at)}</p>
                </div>
              ))}
            </div>
          )}
          <Link to="/app/notifications" className="mt-5 inline-block text-sm font-semibold text-brand-600 hover:underline">View notifications</Link>
        </Card>
      </div>

      <ConfirmModal open={!!confirmRemove} onClose={() => setConfirmRemove(null)}
        onConfirm={() => confirmRemove && remove.mutate(confirmRemove.id)} loading={remove.isPending}
        title="Remove team member?" message={`${confirmRemove?.name} will immediately lose access to this shop.`} />
    </div>
  );
}
