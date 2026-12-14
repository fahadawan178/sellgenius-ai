import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, EyeOff, Pencil, Plus, Star, TicketPercent, Trash2 } from 'lucide-react';
import { CategoryApi, CouponApi, ReviewApi } from '../../api/client';
import type { Category, Coupon, Review } from '../../api/types';
import { useCurrentShop } from '../../lib/hooks';
import { errMsg, fmtDate, fmtMoney, slugify } from '../../lib/utils';
import { toast } from '../../store/ui';
import {
  Badge, Button, Card, ConfirmModal, EmptyState, ErrorState, Field, Input, Modal, PageHeader,
  ProductThumb, Select, SkeletonRows, Stars, Textarea, statusColor,
} from '../../components/ui';
import { ShopGate } from '../../components/shared';

/* ---------------- Categories ---------------- */

export function CategoriesPage() {
  return <ShopGate><CategoriesInner /></ShopGate>;
}

function CategoriesInner() {
  const { shopId, canEdit } = useCurrentShop();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Category | null>(null);
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: '', slug: '', description: '', image_url: '', sort_order: '0', is_active: true });

  const categories = useQuery({ queryKey: ['categories', shopId], queryFn: () => CategoryApi.list(shopId), enabled: !!shopId });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['categories', shopId] });

  const openForm = (c?: Category) => {
    setEditing(c || null);
    setForm(c
      ? { name: c.name, slug: c.slug, description: c.description || '', image_url: c.image_url || '', sort_order: String(c.sort_order), is_active: c.is_active }
      : { name: '', slug: '', description: '', image_url: '', sort_order: '0', is_active: true });
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(), slug: form.slug.trim() || slugify(form.name),
        description: form.description, image_url: form.image_url || undefined,
        sort_order: Number(form.sort_order) || 0, is_active: form.is_active,
      };
      return editing ? CategoryApi.update(shopId, editing.id, body) : CategoryApi.create(shopId, body);
    },
    onSuccess: () => { toast(editing ? 'Category updated' : 'Category created'); setOpen(false); invalidate(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  const remove = useMutation({
    mutationFn: (cid: number) => CategoryApi.remove(shopId, cid),
    onSuccess: () => { toast('Category deleted'); setConfirmDelete(null); invalidate(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Categories" subtitle="Organise products so customers can browse easily."
        actions={canEdit ? <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> Add category</Button> : undefined} />
      {categories.isLoading ? <SkeletonRows /> : categories.error ? (
        <ErrorState error={categories.error} onRetry={() => categories.refetch()} />
      ) : (categories.data || []).length === 0 ? (
        <Card><EmptyState title="No categories yet" message="Create categories like Fashion, Shoes or Accessories to organise your catalogue."
          action={canEdit ? <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> Add category</Button> : undefined} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {(categories.data || []).map((c) => (
            <Card key={c.id} className="overflow-hidden">
              <ProductThumb url={c.image_url} title={c.name} className="h-32 w-full text-3xl" />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{c.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">/{c.slug} · {c.product_count} product(s)</p>
                  </div>
                  <Badge color={c.is_active ? 'green' : 'slate'}>{c.is_active ? 'Active' : 'Hidden'}</Badge>
                </div>
                {c.description && <p className="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{c.description}</p>}
                {canEdit && (
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => openForm(c)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                    <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setConfirmDelete(c)} aria-label="Delete category"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit category' : 'Add category'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="space-y-4">
          <Field label="Name *"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Men's Fashion" required /></Field>
          <Field label="Slug" hint="Used in storefront filter URLs."><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: slugify(e.target.value) })} placeholder={slugify(form.name) || 'mens-fashion'} /></Field>
          <Field label="Description"><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Image URL"><Input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://… or /demo/fashion-1.svg" /></Field>
          <div className="grid grid-cols-2 items-end gap-4">
            <Field label="Sort order"><Input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></Field>
            <label className="flex cursor-pointer items-center gap-2.5 pb-2.5 text-sm font-medium">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-5 w-5 accent-violet-600" /> Visible in store
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>{editing ? 'Save changes' : 'Create category'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal open={!!confirmDelete} onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && remove.mutate(confirmDelete.id)} loading={remove.isPending}
        title="Delete category?" message={`"${confirmDelete?.name}" will be deleted. Products in it will become uncategorised.`} />
    </div>
  );
}

/* ---------------- Coupons ---------------- */

export function CouponsPage() {
  return <ShopGate><CouponsInner /></ShopGate>;
}

function CouponsInner() {
  const { shop, shopId, canEdit } = useCurrentShop();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Coupon | null>(null);
  const [form, setForm] = useState({ code: '', type: 'percent', value: '', min_order: '0', max_uses: '', expires_at: '', is_active: true });

  const coupons = useQuery({ queryKey: ['coupons', shopId], queryFn: () => CouponApi.list(shopId), enabled: !!shopId });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['coupons', shopId] });

  const openForm = (c?: Coupon) => {
    setEditing(c || null);
    setForm(c
      ? { code: c.code, type: c.type, value: String(c.value), min_order: String(c.min_order), max_uses: c.max_uses != null ? String(c.max_uses) : '', expires_at: c.expires_at ? c.expires_at.slice(0, 10) : '', is_active: c.is_active }
      : { code: '', type: 'percent', value: '', min_order: '0', max_uses: '', expires_at: '', is_active: true });
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const body: Partial<Coupon> = {
        code: form.code.trim().toUpperCase(), type: form.type as Coupon['type'],
        value: Number(form.value) || 0, min_order: Number(form.min_order) || 0,
        max_uses: form.max_uses ? Number(form.max_uses) : null,
        expires_at: form.expires_at ? new Date(`${form.expires_at}T23:59:59`).toISOString() : null,
        is_active: form.is_active,
      };
      return editing ? CouponApi.update(shopId, editing.id, body) : CouponApi.create(shopId, body);
    },
    onSuccess: () => { toast(editing ? 'Coupon updated' : 'Coupon created'); setOpen(false); invalidate(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  const remove = useMutation({
    mutationFn: (cid: number) => CouponApi.remove(shopId, cid),
    onSuccess: () => { toast('Coupon deleted'); setConfirmDelete(null); invalidate(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Coupons" subtitle="Discount codes customers can apply at checkout."
        actions={canEdit ? <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> Add coupon</Button> : undefined} />
      {coupons.isLoading ? <SkeletonRows /> : coupons.error ? (
        <ErrorState error={coupons.error} onRetry={() => coupons.refetch()} />
      ) : (coupons.data || []).length === 0 ? (
        <Card><EmptyState title="No coupons yet" message="Create a welcome offer like WELCOME10 to encourage first orders."
          action={canEdit ? <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> Add coupon</Button> : undefined} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(coupons.data || []).map((c) => (
            <Card key={c.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 p-2.5 text-white"><TicketPercent className="h-5 w-5" /></span>
                  <div>
                    <p className="font-mono text-lg font-extrabold tracking-wide">{c.code}</p>
                    <p className="text-sm font-semibold text-brand-600">{c.type === 'percent' ? `${c.value}% off` : `${fmtMoney(c.value, shop?.currency)} off`}</p>
                  </div>
                </div>
                <Badge color={c.is_active ? 'green' : 'slate'}>{c.is_active ? 'Active' : 'Inactive'}</Badge>
              </div>
              <dl className="mt-4 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                <div className="flex justify-between"><dt>Minimum order</dt><dd className="font-semibold">{fmtMoney(c.min_order, shop?.currency)}</dd></div>
                <div className="flex justify-between"><dt>Used</dt><dd className="font-semibold">{c.used_count}{c.max_uses != null ? ` / ${c.max_uses}` : ''}</dd></div>
                <div className="flex justify-between"><dt>Expires</dt><dd className="font-semibold">{c.expires_at ? fmtDate(c.expires_at) : 'Never'}</dd></div>
              </dl>
              {canEdit && (
                <div className="mt-4 flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => openForm(c)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                  <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setConfirmDelete(c)} aria-label="Delete coupon"><Trash2 className="h-4 w-4" /></Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit coupon' : 'Add coupon'}>
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="space-y-4">
          <Field label="Coupon code *"><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WELCOME10" required className="font-mono" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Discount type">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed amount</option>
              </Select>
            </Field>
            <Field label={form.type === 'percent' ? 'Percent off *' : `Amount off (${shop?.currency || 'PKR'}) *`}>
              <Input type="number" min={0} step="any" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required placeholder={form.type === 'percent' ? '10' : '500'} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Minimum order"><Input type="number" min={0} step="any" value={form.min_order} onChange={(e) => setForm({ ...form, min_order: e.target.value })} /></Field>
            <Field label="Max uses" hint="Leave empty for unlimited."><Input type="number" min={1} value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} placeholder="Unlimited" /></Field>
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            <Field label="Expiry date"><Input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} /></Field>
            <label className="flex cursor-pointer items-center gap-2.5 pb-2.5 text-sm font-medium">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-5 w-5 accent-violet-600" /> Active
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>{editing ? 'Save changes' : 'Create coupon'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal open={!!confirmDelete} onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && remove.mutate(confirmDelete.id)} loading={remove.isPending}
        title="Delete coupon?" message={`Coupon "${confirmDelete?.code}" will stop working immediately.`} />
    </div>
  );
}

/* ---------------- Reviews ---------------- */

export function ReviewsPage() {
  return <ShopGate><ReviewsInner /></ShopGate>;
}

function ReviewsInner() {
  const { shopId, canEdit } = useCurrentShop();
  const qc = useQueryClient();
  const [status, setStatus] = useState('all');
  const reviews = useQuery({ queryKey: ['reviews', shopId, status], queryFn: () => ReviewApi.list(shopId, status), enabled: !!shopId });

  const update = useMutation({
    mutationFn: ({ rid, s }: { rid: number; s: string }) => ReviewApi.update(shopId, rid, s),
    onSuccess: (_d, v) => { toast(`Review ${v.s}`); qc.invalidateQueries({ queryKey: ['reviews', shopId] }); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Reviews" subtitle="Approve or hide customer reviews shown on product pages."
        actions={
          <Select className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Review status filter">
            <option value="all">All reviews</option><option value="approved">Approved</option>
            <option value="pending">Pending</option><option value="hidden">Hidden</option>
          </Select>
        } />
      {reviews.isLoading ? <SkeletonRows /> : reviews.error ? (
        <ErrorState error={reviews.error} onRetry={() => reviews.refetch()} />
      ) : (reviews.data || []).length === 0 ? (
        <Card><EmptyState title="No reviews here" message="Customer reviews submitted on your storefront will appear here for moderation." /></Card>
      ) : (
        <div className="space-y-4">
          {(reviews.data || []).map((r: Review) => (
            <Card key={r.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 font-bold text-white">{r.name.slice(0, 1).toUpperCase()}</span>
                  <div>
                    <p className="font-bold">{r.name} <span className="font-normal text-slate-500 dark:text-slate-400">on {r.product_title || `Product #${r.product_id}`}</span></p>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><Stars value={r.rating} /> {fmtDate(r.created_at)}</p>
                  </div>
                </div>
                <Badge color={statusColor(r.status)}>{r.status}</Badge>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{r.comment}</p>
              {canEdit && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {r.status !== 'approved' && (
                    <Button size="sm" loading={update.isPending} onClick={() => update.mutate({ rid: r.id, s: 'approved' })}><Check className="h-4 w-4" /> Approve</Button>
                  )}
                  {r.status !== 'hidden' && (
                    <Button size="sm" variant="outline" loading={update.isPending} onClick={() => update.mutate({ rid: r.id, s: 'hidden' })}><EyeOff className="h-4 w-4" /> Hide</Button>
                  )}
                  {r.status === 'hidden' && (
                    <Button size="sm" variant="outline" loading={update.isPending} onClick={() => update.mutate({ rid: r.id, s: 'pending' })}><Star className="h-4 w-4" /> Move to pending</Button>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
