import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Boxes, History, Mail, MapPin, Phone, Search, ShoppingBag } from 'lucide-react';
import { CustomerApi, InventoryApi, OrderApi } from '../../api/client';
import type { InventoryItem, Order } from '../../api/types';
import { useCurrentShop, useDebounced } from '../../lib/hooks';
import { cn, errMsg, fmtDate, fmtDateTime, fmtMoney, titleCase } from '../../lib/utils';
import { toast } from '../../store/ui';
import {
  Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Pagination,
  ProductThumb, Select, SkeletonRows, Textarea, statusColor,
} from '../../components/ui';
import { ShopGate } from '../../components/shared';

/* ---------------- Inventory ---------------- */

export function InventoryPage() {
  return <ShopGate><InventoryInner /></ShopGate>;
}

function InventoryInner() {
  const { shopId, canEdit } = useCurrentShop();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const [status, setStatus] = useState('all');
  const [adjusting, setAdjusting] = useState<InventoryItem | null>(null);
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');

  const params: Record<string, unknown> = { status };
  if (debounced) params.search = debounced;
  const inventory = useQuery({ queryKey: ['inventory', shopId, params], queryFn: () => InventoryApi.list(shopId, params), enabled: !!shopId });
  const movements = useQuery({ queryKey: ['movements', shopId], queryFn: () => InventoryApi.movements(shopId), enabled: !!shopId });

  const adjust = useMutation({
    mutationFn: () => InventoryApi.adjust(shopId, adjusting!.product_id, Number(delta), reason.trim() || 'Manual adjustment'),
    onSuccess: () => {
      toast('Stock updated');
      setAdjusting(null); setDelta(''); setReason('');
      qc.invalidateQueries({ queryKey: ['inventory', shopId] });
      qc.invalidateQueries({ queryKey: ['movements', shopId] });
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const stockBadge = (item: InventoryItem) =>
    item.stock_quantity === 0 ? <Badge color="rose">Out of stock</Badge>
      : item.stock_quantity <= item.low_stock_threshold ? <Badge color="amber">Low stock</Badge>
        : <Badge color="green">In stock</Badge>;

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Inventory" subtitle="Track stock levels and record every adjustment." />
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search products or SKU…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="flex rounded-xl border border-slate-300 p-1 dark:border-slate-700">
            {[['all', 'All'], ['in', 'In stock'], ['low', 'Low'], ['out', 'Out']].map(([v, label]) => (
              <button key={v} onClick={() => setStatus(v)} className={cn('rounded-lg px-3 py-1.5 text-sm font-semibold transition', status === v && 'bg-brand-600 text-white')}>{label}</button>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {inventory.isLoading ? <SkeletonRows /> : inventory.error ? (
            <ErrorState error={inventory.error} onRetry={() => inventory.refetch()} />
          ) : (inventory.data || []).length === 0 ? (
            <Card><EmptyState title="Nothing here" message="No products match this filter." /></Card>
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
                  <tr><th className="th">Product</th><th className="th">Stock</th><th className="th">Alert at</th><th className="th">Status</th>{canEdit && <th className="th text-right">Action</th>}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(inventory.data || []).map((item) => (
                    <tr key={item.product_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="td">
                        <div className="flex items-center gap-3">
                          <ProductThumb url={item.image_url} title={item.title} className="h-11 w-11 shrink-0 rounded-xl" />
                          <div className="min-w-0">
                            <p className="max-w-[240px] truncate font-semibold">{item.title}</p>
                            {item.sku && <p className="text-xs text-slate-500 dark:text-slate-400">SKU {item.sku}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="td text-base font-extrabold">{item.stock_quantity}</td>
                      <td className="td">{item.low_stock_threshold}</td>
                      <td className="td">{stockBadge(item)}</td>
                      {canEdit && (
                        <td className="td text-right">
                          <Button size="sm" variant="outline" onClick={() => { setAdjusting(item); setDelta(''); setReason(''); }}><Boxes className="h-3.5 w-3.5" /> Adjust</Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>

        <Card className="p-5">
          <h3 className="mb-4 flex items-center gap-2 font-extrabold"><History className="h-5 w-5 text-brand-600" /> Recent movements</h3>
          {movements.isLoading ? <SkeletonRows n={4} /> : (movements.data || []).length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Stock changes from orders and manual adjustments will appear here.</p>
          ) : (
            <div className="space-y-3">
              {(movements.data || []).slice(0, 15).map((m) => (
                <div key={m.id} className="flex items-start gap-3 text-sm">
                  <span className={cn('mt-0.5 rounded-lg px-2 py-0.5 font-mono text-xs font-bold', m.delta >= 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300')}>
                    {m.delta >= 0 ? `+${m.delta}` : m.delta}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.product_title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{m.reason || 'Adjustment'} · {fmtDateTime(m.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal open={!!adjusting} onClose={() => setAdjusting(null)} title="Adjust stock">
        {adjusting && (
          <form onSubmit={(e) => { e.preventDefault(); adjust.mutate(); }} className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <ProductThumb url={adjusting.image_url} title={adjusting.title} className="h-12 w-12 rounded-xl" />
              <div>
                <p className="font-bold">{adjusting.title}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">Current stock: <strong>{adjusting.stock_quantity}</strong></p>
              </div>
            </div>
            <Field label="Change (+ add / − remove) *" hint={delta ? `New stock will be ${adjusting.stock_quantity + (Number(delta) || 0)}` : 'Example: 20 to add twenty, -3 to remove three.'}>
              <Input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="e.g. 20 or -3" required />
            </Field>
            <div className="flex flex-wrap gap-2">
              {[10, 25, 50, -1, -5].map((n) => (
                <Button key={n} type="button" size="sm" variant="outline" onClick={() => setDelta(String(n))}>{n > 0 ? `+${n}` : n}</Button>
              ))}
            </div>
            <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Restock, damaged items, stock count…" /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAdjusting(null)}>Cancel</Button>
              <Button type="submit" loading={adjust.isPending} disabled={!delta || Number(delta) === 0}>Save adjustment</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ---------------- Orders ---------------- */

const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

export function OrdersPage() {
  return <ShopGate><OrdersInner /></ShopGate>;
}

function OrdersInner() {
  const { shop, shopId } = useCurrentShop();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const params: Record<string, unknown> = { page, page_size: 20 };
  if (debounced) params.search = debounced;
  if (status !== 'all') params.status = status;
  const orders = useQuery({ queryKey: ['orders', shopId, params], queryFn: () => OrderApi.list(shopId, params), enabled: !!shopId });

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Orders" subtitle={`${orders.data?.total ?? 0} order(s) in ${shop?.name || 'your shop'}`} />
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search order number, customer, phone…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Select className="w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Order status filter">
            <option value="all">All statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        </div>
      </Card>

      {orders.isLoading ? <SkeletonRows /> : orders.error ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : (orders.data?.items || []).length === 0 ? (
        <Card><EmptyState title="No orders found" message="When customers check out from your storefront, their orders will appear here." /></Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
              <tr><th className="th">Order</th><th className="th">Customer</th><th className="th">Items</th><th className="th">Total</th><th className="th">Payment</th><th className="th">Status</th><th className="th">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(orders.data?.items || []).map((o) => (
                <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td"><Link to={`/app/orders/${o.id}`} className="font-bold text-brand-600 hover:underline">{o.order_number}</Link></td>
                  <td className="td">
                    <p className="font-semibold">{o.customer_name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{o.city} · {o.phone}</p>
                  </td>
                  <td className="td">{o.items.reduce((a, i) => a + i.quantity, 0)}</td>
                  <td className="td font-bold">{fmtMoney(o.total, shop?.currency)}</td>
                  <td className="td"><Badge color={statusColor(o.payment_status)}>{o.payment_status}</Badge><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{titleCase(o.payment_method)}</p></td>
                  <td className="td"><Badge color={statusColor(o.status)}>{o.status}</Badge></td>
                  <td className="td">{fmtDate(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {orders.data && <Pagination page={page} total={orders.data.total} pageSize={20} onPage={setPage} />}
    </div>
  );
}

export function OrderDetailPage() {
  return <ShopGate><OrderDetailInner /></ShopGate>;
}

function OrderDetailInner() {
  const { oid } = useParams();
  const { shop, shopId } = useCurrentShop();
  const qc = useQueryClient();
  const [note, setNote] = useState<string | null>(null);

  const order = useQuery({
    queryKey: ['order', shopId, oid],
    queryFn: () => OrderApi.get(shopId, Number(oid)),
    enabled: !!shopId && !!oid,
  });

  const update = useMutation({
    mutationFn: (body: { status?: string; payment_status?: string; internal_note?: string }) => OrderApi.update(shopId, Number(oid), body),
    onSuccess: (o) => {
      toast('Order updated');
      qc.setQueryData(['order', shopId, oid], o);
      qc.invalidateQueries({ queryKey: ['orders', shopId] });
      qc.invalidateQueries({ queryKey: ['overview', shopId] });
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  if (order.isLoading) return <SkeletonRows n={5} />;
  if (order.error || !order.data) return <ErrorState error={order.error} onRetry={() => order.refetch()} />;
  const o: Order = order.data;
  const currency = shop?.currency;

  return (
    <div className="animate-fadeUp">
      <Link to="/app/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" /> Back to orders</Link>
      <PageHeader
        title={`Order ${o.order_number}`}
        subtitle={`Placed ${fmtDateTime(o.created_at)} · ${titleCase(o.shipping_method)} shipping`}
        actions={<><Badge color={statusColor(o.status)}>{o.status}</Badge><Badge color={statusColor(o.payment_status)}>Payment: {o.payment_status}</Badge></>}
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="p-6">
            <h3 className="mb-4 flex items-center gap-2 font-extrabold"><ShoppingBag className="h-5 w-5 text-brand-600" /> Items</h3>
            <div className="space-y-4">
              {o.items.map((item) => (
                <div key={item.id} className="flex items-center gap-4">
                  <ProductThumb url={item.image_url} title={item.product_title} className="h-16 w-16 shrink-0 rounded-2xl" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{item.product_title}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {item.variant_name ? `${item.variant_name} · ` : ''}{fmtMoney(item.unit_price, currency)} × {item.quantity}
                    </p>
                  </div>
                  <strong>{fmtMoney(item.line_total, currency)}</strong>
                </div>
              ))}
            </div>
            <dl className="mt-6 space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Subtotal</dt><dd className="font-semibold">{fmtMoney(o.subtotal, currency)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between text-emerald-600"><dt>Discount{o.coupon_code ? ` (${o.coupon_code})` : ''}</dt><dd className="font-semibold">−{fmtMoney(o.discount, currency)}</dd></div>}
              <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Shipping</dt><dd className="font-semibold">{o.shipping_fee === 0 ? 'Free' : fmtMoney(o.shipping_fee, currency)}</dd></div>
              {o.tax > 0 && <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Tax</dt><dd className="font-semibold">{fmtMoney(o.tax, currency)}</dd></div>}
              <div className="flex justify-between border-t border-slate-200 pt-3 text-base dark:border-slate-800"><dt className="font-extrabold">Total</dt><dd className="font-extrabold">{fmtMoney(o.total, currency)}</dd></div>
            </dl>
          </Card>

          <Card className="p-6">
            <h3 className="mb-4 font-extrabold">Timeline</h3>
            {(o.status_history || []).length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No status changes recorded yet.</p>
            ) : (
              <ol className="relative space-y-5 border-l-2 border-slate-200 pl-6 dark:border-slate-700">
                {o.status_history.map((h, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-brand-600 dark:border-slate-900" />
                    <p className="font-bold capitalize">{h.status}</p>
                    {h.note && <p className="text-sm text-slate-600 dark:text-slate-300">{h.note}</p>}
                    <p className="text-xs text-slate-500 dark:text-slate-400">{fmtDateTime(h.created_at)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">Update order</h3>
            <Field label="Order status">
              <Select value={o.status} disabled={update.isPending} onChange={(e) => update.mutate({ status: e.target.value })}>
                {ORDER_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
              </Select>
            </Field>
            {o.status !== 'cancelled' && <p className="text-xs text-slate-500 dark:text-slate-400">Cancelling an order returns its items to stock automatically.</p>}
            <Field label="Payment status" hint={`Method: ${titleCase(o.payment_method)}`}>
              <Select value={o.payment_status} disabled={update.isPending} onChange={(e) => update.mutate({ payment_status: e.target.value })}>
                {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
              </Select>
            </Field>
            <Field label="Internal note" hint="Only your team can see this.">
              <Textarea rows={3} value={note ?? o.internal_note ?? ''} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer asked for evening delivery…" />
            </Field>
            <Button className="w-full" loading={update.isPending} disabled={note === null || note === (o.internal_note ?? '')}
              onClick={() => update.mutate({ internal_note: note ?? '' })}>Save note</Button>
          </Card>

          <Card className="space-y-3 p-6">
            <h3 className="font-extrabold">Customer</h3>
            <p className="font-bold">{o.customer_name}</p>
            <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><Mail className="h-4 w-4 text-slate-400" /> {o.email}</p>
            <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><Phone className="h-4 w-4 text-slate-400" /> {o.phone}</p>
            <p className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /> {o.address}, {o.city}</p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Customers ---------------- */

export function CustomersPage() {
  return <ShopGate><CustomersInner /></ShopGate>;
}

function CustomersInner() {
  const { shop, shopId } = useCurrentShop();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const customers = useQuery({
    queryKey: ['customers', shopId, debounced],
    queryFn: () => CustomerApi.list(shopId, debounced || undefined),
    enabled: !!shopId,
  });

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Customers" subtitle="Everyone who has ordered from your shop." />
      <Card className="mb-5 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search by name, email or phone…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Card>
      {customers.isLoading ? <SkeletonRows /> : customers.error ? (
        <ErrorState error={customers.error} onRetry={() => customers.refetch()} />
      ) : (customers.data || []).length === 0 ? (
        <Card><EmptyState title="No customers yet" message="Customers appear here automatically after their first order." /></Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
              <tr><th className="th">Customer</th><th className="th">Contact</th><th className="th">City</th><th className="th">Orders</th><th className="th">Total spent</th><th className="th">Since</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(customers.data || []).map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="td">
                    <Link to={`/app/customers/${c.id}`} className="flex items-center gap-3 font-bold text-brand-600 hover:underline">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-sm text-white">{c.name.slice(0, 1).toUpperCase()}</span>
                      {c.name}
                    </Link>
                  </td>
                  <td className="td"><p>{c.email}</p>{c.phone && <p className="text-xs text-slate-500 dark:text-slate-400">{c.phone}</p>}</td>
                  <td className="td">{c.city || '—'}</td>
                  <td className="td font-semibold">{c.orders_count}</td>
                  <td className="td font-bold">{fmtMoney(c.total_spent, shop?.currency)}</td>
                  <td className="td">{fmtDate(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

export function CustomerDetailPage() {
  return <ShopGate><CustomerDetailInner /></ShopGate>;
}

function CustomerDetailInner() {
  const { cid } = useParams();
  const { shop, shopId } = useCurrentShop();
  const customer = useQuery({
    queryKey: ['customer', shopId, cid],
    queryFn: () => CustomerApi.get(shopId, Number(cid)),
    enabled: !!shopId && !!cid,
  });

  if (customer.isLoading) return <SkeletonRows n={5} />;
  if (customer.error || !customer.data) return <ErrorState error={customer.error} onRetry={() => customer.refetch()} />;
  const c = customer.data;

  return (
    <div className="animate-fadeUp">
      <Link to="/app/customers" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" /> Back to customers</Link>
      <PageHeader title={c.name} subtitle={`Customer since ${fmtDate(c.created_at)}`} />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="space-y-3 p-6">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-2xl font-black text-white">{c.name.slice(0, 1).toUpperCase()}</span>
          <p className="flex items-center gap-2 text-sm"><Mail className="h-4 w-4 text-slate-400" /> {c.email}</p>
          {c.phone && <p className="flex items-center gap-2 text-sm"><Phone className="h-4 w-4 text-slate-400" /> {c.phone}</p>}
          {c.city && <p className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-slate-400" /> {c.city}</p>}
          <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Total orders</dt><dd className="font-bold">{c.orders_count}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Total spent</dt><dd className="font-bold">{fmtMoney(c.total_spent, shop?.currency)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Avg order</dt><dd className="font-bold">{c.orders_count ? fmtMoney(c.total_spent / c.orders_count, shop?.currency) : '—'}</dd></div>
          </dl>
        </Card>
        <Card className="p-6 xl:col-span-2">
          <h3 className="mb-4 font-extrabold">Order history</h3>
          {(c.orders || []).length === 0 ? (
            <EmptyState title="No orders" message="This customer hasn't ordered yet." />
          ) : (
            <div className="space-y-3">
              {(c.orders || []).map((o) => (
                <Link key={o.id} to={`/app/orders/${o.id}`} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 transition hover:border-brand-300 hover:bg-brand-50/50 dark:border-slate-700 dark:hover:bg-brand-950/20">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{o.order_number}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{fmtDate(o.created_at)} · {o.items.reduce((a, i) => a + i.quantity, 0)} item(s)</p>
                  </div>
                  <Badge color={statusColor(o.status)}>{o.status}</Badge>
                  <strong>{fmtMoney(o.total, shop?.currency)}</strong>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
