import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download, Grid2x2, List, Pencil, Plus, Search, Sparkles, Trash2, Upload, X,
} from 'lucide-react';
import { CategoryApi, ProductApi, ShopApi, type ProductPayload } from '../../api/client';
import type { Product, Variant } from '../../api/types';
import { useCurrentShop, useDebounced } from '../../lib/hooks';
import { cn, downloadBlob, errMsg, fmtMoney, resolveUrl } from '../../lib/utils';
import { toast } from '../../store/ui';
import {
  Badge, Button, Card, ConfirmModal, EmptyState, ErrorState, Field, Input, PageHeader,
  Pagination, ProductThumb, Select, SkeletonRows, Stars, Textarea, statusColor,
} from '../../components/ui';
import { ShopGate } from '../../components/shared';

/* ---------------- List ---------------- */

export function ProductsPage() {
  return <ShopGate><ProductsInner /></ShopGate>;
}

function ProductsInner() {
  const { shop, shopId, canEdit } = useCurrentShop();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const [status, setStatus] = useState('all');
  const [categoryId, setCategoryId] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'table' | 'grid'>('table');
  const [selected, setSelected] = useState<number[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const categories = useQuery({ queryKey: ['categories', shopId], queryFn: () => CategoryApi.list(shopId), enabled: !!shopId });
  const params: Record<string, unknown> = { page, page_size: 20, sort };
  if (debounced) params.search = debounced;
  if (status !== 'all') params.status = status;
  if (categoryId) params.category_id = Number(categoryId);
  const products = useQuery({ queryKey: ['products', shopId, params], queryFn: () => ProductApi.list(shopId, params), enabled: !!shopId });

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['products', shopId] }); setSelected([]); };
  const bulk = useMutation({
    mutationFn: (action: string) => ProductApi.bulk(shopId, action, selected),
    onSuccess: (_d, action) => { toast(`Bulk action "${action}" applied to ${selected.length} product(s)`); invalidate(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  const remove = useMutation({
    mutationFn: (pid: number) => ProductApi.remove(shopId, pid),
    onSuccess: () => { toast('Product deleted'); setConfirmDelete(null); invalidate(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const exportCsv = async () => {
    try { downloadBlob(await ProductApi.exportCsv(shopId), `${shop?.slug || 'shop'}-products.csv`); toast('Products CSV downloaded'); }
    catch (e) { toast(errMsg(e), 'error'); }
  };
  const importCsv = async (file: File) => {
    try {
      const res = await ProductApi.importCsv(shopId, file);
      toast(`Imported ${res.created} product(s)${res.errors?.length ? `, ${res.errors.length} error(s): ${res.errors[0]}` : ''}`, res.errors?.length ? 'info' : 'success');
      invalidate();
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  const items = products.data?.items || [];
  const allSelected = items.length > 0 && items.every((p) => selected.includes(p.id));
  const toggleAll = () => setSelected(allSelected ? [] : items.map((p) => p.id));
  const toggleOne = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="animate-fadeUp">
      <PageHeader
        title="Products"
        subtitle={`${products.data?.total ?? 0} product(s) in ${shop?.name || 'your shop'}`}
        actions={
          canEdit ? (
            <>
              <input ref={importRef} type="file" accept=".csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); e.target.value = ''; }} />
              <Button variant="outline" onClick={() => importRef.current?.click()}><Upload className="h-4 w-4" /> Import CSV</Button>
              <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</Button>
              <Link to="/app/products/new"><Button><Plus className="h-4 w-4" /> Add product</Button></Link>
            </>
          ) : undefined
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search by title or SKU…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Select className="w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status filter">
            <option value="all">All statuses</option><option value="published">Published</option>
            <option value="draft">Draft</option><option value="archived">Archived</option>
          </Select>
          <Select className="w-auto" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }} aria-label="Category filter">
            <option value="">All categories</option>
            {(categories.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select className="w-auto" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="newest">Newest first</option><option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option><option value="title">Title A–Z</option>
            <option value="stock">Stock level</option>
          </Select>
          <div className="flex rounded-xl border border-slate-300 p-1 dark:border-slate-700">
            <button onClick={() => setView('table')} aria-label="Table view" className={cn('rounded-lg p-2', view === 'table' && 'bg-brand-600 text-white')}><List className="h-4 w-4" /></button>
            <button onClick={() => setView('grid')} aria-label="Grid view" className={cn('rounded-lg p-2', view === 'grid' && 'bg-brand-600 text-white')}><Grid2x2 className="h-4 w-4" /></button>
          </div>
        </div>
        {canEdit && selected.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 px-4 py-3 dark:bg-brand-950/40">
            <span className="text-sm font-bold">{selected.length} selected</span>
            <Button size="sm" loading={bulk.isPending} onClick={() => bulk.mutate('publish')}>Publish</Button>
            <Button size="sm" variant="outline" loading={bulk.isPending} onClick={() => bulk.mutate('draft')}>Move to draft</Button>
            <Button size="sm" variant="outline" loading={bulk.isPending} onClick={() => bulk.mutate('archive')}>Archive</Button>
            <Button size="sm" variant="danger" loading={bulk.isPending} onClick={() => bulk.mutate('delete')}>Delete</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
          </div>
        )}
      </Card>

      {products.isLoading ? <SkeletonRows n={6} /> : products.error ? (
        <ErrorState error={products.error} onRetry={() => products.refetch()} />
      ) : items.length === 0 ? (
        <Card><EmptyState title="No products found" message="Try a different search or filter — or add your first product and let AI write its listing."
          action={canEdit ? <Link to="/app/products/new"><Button><Plus className="h-4 w-4" /> Add product</Button></Link> : undefined} /></Card>
      ) : view === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((p) => (
            <Card key={p.id} className="overflow-hidden">
              <div className="relative">
                <ProductThumb url={p.images[0]?.url} title={p.title} className="h-44 w-full" />
                <Badge color={statusColor(p.status)} className="absolute left-3 top-3">{p.status}</Badge>
                {canEdit && <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggleOne(p.id)} className="absolute right-3 top-3 h-5 w-5 accent-violet-600" aria-label={`Select ${p.title}`} />}
              </div>
              <div className="p-4">
                <p className="truncate font-bold">{p.title}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{p.category_name || 'No category'} · Stock {p.stock_quantity}</p>
                <div className="mt-2 flex items-center justify-between">
                  <strong>{fmtMoney(p.price, shop?.currency)}</strong>
                  {p.rating_count > 0 && <Stars value={p.rating_avg} />}
                </div>
                {canEdit && (
                  <div className="mt-3 flex gap-2">
                    <Link to={`/app/products/${p.id}/edit`} className="flex-1"><Button size="sm" variant="outline" className="w-full"><Pencil className="h-3.5 w-3.5" /> Edit</Button></Link>
                    <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setConfirmDelete(p)} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                {canEdit && <th className="th w-10"><input type="checkbox" checked={allSelected} onChange={toggleAll} className="h-4 w-4 accent-violet-600" aria-label="Select all" /></th>}
                <th className="th">Product</th><th className="th">Category</th><th className="th">Price</th>
                <th className="th">Stock</th><th className="th">Status</th><th className="th">Rating</th>
                {canEdit && <th className="th text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((p) => (
                <tr key={p.id} className="transition hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  {canEdit && <td className="td"><input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggleOne(p.id)} className="h-4 w-4 accent-violet-600" aria-label={`Select ${p.title}`} /></td>}
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <ProductThumb url={p.images[0]?.url} title={p.title} className="h-12 w-12 shrink-0 rounded-xl" />
                      <div className="min-w-0">
                        <p className="max-w-[260px] truncate font-semibold text-slate-900 dark:text-white">{p.title} {p.featured && <Badge color="amber">Featured</Badge>}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{p.sku ? `SKU ${p.sku}` : `/${p.slug}`}</p>
                      </div>
                    </div>
                  </td>
                  <td className="td">{p.category_name || '—'}</td>
                  <td className="td font-semibold">{fmtMoney(p.price, shop?.currency)}</td>
                  <td className="td">
                    <span className={cn('font-semibold', p.stock_quantity === 0 && 'text-rose-600', p.stock_quantity > 0 && p.stock_quantity <= p.low_stock_threshold && 'text-amber-600')}>
                      {p.stock_quantity}
                    </span>
                  </td>
                  <td className="td"><Badge color={statusColor(p.status)}>{p.status}</Badge></td>
                  <td className="td">{p.rating_count > 0 ? <span className="flex items-center gap-1.5"><Stars value={p.rating_avg} /> <span className="text-xs">({p.rating_count})</span></span> : '—'}</td>
                  {canEdit && (
                    <td className="td">
                      <div className="flex justify-end gap-1">
                        <Link to={`/app/products/${p.id}/edit`}><Button size="sm" variant="ghost" aria-label="Edit"><Pencil className="h-4 w-4" /></Button></Link>
                        <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setConfirmDelete(p)} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {products.data && <Pagination page={page} total={products.data.total} pageSize={20} onPage={setPage} />}

      <ConfirmModal open={!!confirmDelete} onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && remove.mutate(confirmDelete.id)} loading={remove.isPending}
        title="Delete product?" message={`"${confirmDelete?.title}" will be permanently deleted from your shop.`} />
    </div>
  );
}

/* ---------------- Form (add / edit) ---------------- */

export function ProductFormPage() {
  return <ShopGate><ProductFormInner /></ShopGate>;
}

function ProductFormInner() {
  const { id } = useParams();
  const editingId = id ? Number(id) : null;
  const { shop, shopId } = useCurrentShop();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const categories = useQuery({ queryKey: ['categories', shopId], queryFn: () => CategoryApi.list(shopId), enabled: !!shopId });
  const existing = useQuery({
    queryKey: ['product', shopId, editingId],
    queryFn: () => ProductApi.get(shopId, editingId as number),
    enabled: !!shopId && !!editingId,
  });

  const [form, setForm] = useState({
    title: '', category_id: '', short_description: '', description: '',
    price: '', compare_at_price: '', cost_price: '', sku: '', tags: '',
    seo_title: '', seo_description: '', status: 'draft', featured: false,
    stock_quantity: '0', low_stock_threshold: '5',
  });
  const [images, setImages] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [variants, setVariants] = useState<Variant[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setForm({
      title: p.title, category_id: p.category_id ? String(p.category_id) : '',
      short_description: p.short_description || '', description: p.description || '',
      price: String(p.price), compare_at_price: p.compare_at_price != null ? String(p.compare_at_price) : '',
      cost_price: p.cost_price != null ? String(p.cost_price) : '', sku: p.sku || '',
      tags: (p.tags || []).join(', '), seo_title: p.seo_title || '', seo_description: p.seo_description || '',
      status: p.status, featured: p.featured,
      stock_quantity: String(p.stock_quantity), low_stock_threshold: String(p.low_stock_threshold),
    });
    setImages((p.images || []).map((i) => i.url));
    setVariants(p.variants || []);
  }, [existing.data]);

  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => {
      const payload: ProductPayload = {
        title: form.title.trim(),
        category_id: form.category_id ? Number(form.category_id) : null,
        short_description: form.short_description, description: form.description,
        price: Number(form.price) || 0,
        compare_at_price: form.compare_at_price ? Number(form.compare_at_price) : null,
        cost_price: form.cost_price ? Number(form.cost_price) : null,
        sku: form.sku || undefined,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        seo_title: form.seo_title, seo_description: form.seo_description,
        status: form.status, featured: form.featured,
        stock_quantity: Number(form.stock_quantity) || 0,
        low_stock_threshold: Number(form.low_stock_threshold) || 0,
        images,
        variants: variants.filter((v) => v.name.trim()).map((v) => ({
          name: v.name.trim(), sku: v.sku || undefined,
          price_delta: Number(v.price_delta) || 0, stock_quantity: Number(v.stock_quantity) || 0,
        })),
      };
      return editingId ? ProductApi.update(shopId, editingId, payload) : ProductApi.create(shopId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products', shopId] });
      toast(editingId ? 'Product updated' : 'Product created');
      navigate('/app/products');
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const res = await ShopApi.uploadImage(shopId, file);
      setImages((imgs) => [...imgs, res.url]);
      toast('Image uploaded');
    } catch (e) { toast(errMsg(e), 'error'); }
    finally { setUploading(false); }
  };

  if (editingId && existing.isLoading) return <SkeletonRows n={6} />;
  if (editingId && existing.error) return <ErrorState error={existing.error} onRetry={() => existing.refetch()} />;

  return (
    <div className="animate-fadeUp">
      <PageHeader
        title={editingId ? 'Edit product' : 'Add product'}
        subtitle={editingId ? `Editing in ${shop?.name}` : `New product for ${shop?.name}. Tip: use AI Studio to write the listing for you.`}
        actions={<Link to="/app/ai-studio"><Button variant="outline"><Sparkles className="h-4 w-4 text-brand-600" /> Write with AI</Button></Link>}
      />
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">Basic details</h3>
            <Field label="Product title *"><Input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Premium Cotton T-Shirt" required /></Field>
            <Field label="Short description"><Textarea rows={2} value={form.short_description} onChange={(e) => set('short_description', e.target.value)} placeholder="One or two lines shown in listings…" /></Field>
            <Field label="Full description"><Textarea rows={6} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Detailed description, materials, sizing, care instructions…" /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <Select value={form.category_id} onChange={(e) => set('category_id', e.target.value)}>
                  <option value="">No category</option>
                  {(categories.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Tags (comma separated)"><Input value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="cotton, summer, men" /></Field>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">Images</h3>
            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {images.map((url, i) => (
                  <div key={`${url}-${i}`} className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                    <img src={resolveUrl(url)} alt="" className="h-28 w-full object-cover" />
                    {i === 0 && <Badge color="violet" className="absolute left-2 top-2">Main</Badge>}
                    <button type="button" aria-label="Remove image" onClick={() => setImages(images.filter((_, x) => x !== i))}
                      className="absolute right-2 top-2 rounded-full bg-slate-950/70 p-1 text-white opacity-0 transition group-hover:opacity-100"><X className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Input className="min-w-[220px] flex-1" placeholder="Paste an image URL (https://… or /demo/fashion-1.svg)" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
              <Button type="button" variant="outline" onClick={() => { if (imageUrl.trim()) { setImages([...images, imageUrl.trim()]); setImageUrl(''); } }}>Add URL</Button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
              <Button type="button" variant="outline" loading={uploading} onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /> Upload</Button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">First image is the main product photo. Uploads: PNG/JPG/WebP/GIF/SVG, max 5MB.</p>
          </Card>

          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold">Variants</h3>
              <Button type="button" size="sm" variant="outline" onClick={() => setVariants([...variants, { name: '', sku: '', price_delta: 0, stock_quantity: 0 }])}>
                <Plus className="h-4 w-4" /> Add variant
              </Button>
            </div>
            {variants.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No variants. Add sizes, colours or options — each with its own price adjustment and stock.</p>}
            {variants.map((v, i) => (
              <div key={i} className="grid gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-[1fr_1fr_130px_120px_auto]">
                <Input placeholder="Name (e.g. Large / Red)" value={v.name} onChange={(e) => setVariants(variants.map((x, xi) => xi === i ? { ...x, name: e.target.value } : x))} />
                <Input placeholder="Variant SKU" value={v.sku || ''} onChange={(e) => setVariants(variants.map((x, xi) => xi === i ? { ...x, sku: e.target.value } : x))} />
                <Input type="number" step="any" placeholder="Price +/-" value={v.price_delta} onChange={(e) => setVariants(variants.map((x, xi) => xi === i ? { ...x, price_delta: Number(e.target.value) } : x))} />
                <Input type="number" min={0} placeholder="Stock" value={v.stock_quantity} onChange={(e) => setVariants(variants.map((x, xi) => xi === i ? { ...x, stock_quantity: Number(e.target.value) } : x))} />
                <Button type="button" variant="ghost" className="text-rose-600" aria-label="Remove variant" onClick={() => setVariants(variants.filter((_, xi) => xi !== i))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">SEO</h3>
            <Field label="SEO title"><Input value={form.seo_title} onChange={(e) => set('seo_title', e.target.value)} placeholder="Title shown in search engines" /></Field>
            <Field label="SEO description"><Textarea rows={2} value={form.seo_description} onChange={(e) => set('seo_description', e.target.value)} placeholder="Meta description (about 150 characters)" /></Field>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">Pricing &amp; stock</h3>
            <Field label={`Price (${shop?.currency || 'PKR'}) *`}><Input type="number" min={0} step="any" value={form.price} onChange={(e) => set('price', e.target.value)} required placeholder="0" /></Field>
            <Field label="Compare-at price" hint="Original price shown crossed out."><Input type="number" min={0} step="any" value={form.compare_at_price} onChange={(e) => set('compare_at_price', e.target.value)} placeholder="Optional" /></Field>
            <Field label="Cost price" hint="Your cost — never shown to customers."><Input type="number" min={0} step="any" value={form.cost_price} onChange={(e) => set('cost_price', e.target.value)} placeholder="Optional" /></Field>
            <Field label="SKU"><Input value={form.sku} onChange={(e) => set('sku', e.target.value)} placeholder="e.g. TSH-001" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Stock quantity"><Input type="number" min={0} value={form.stock_quantity} onChange={(e) => set('stock_quantity', e.target.value)} /></Field>
              <Field label="Low-stock alert at"><Input type="number" min={0} value={form.low_stock_threshold} onChange={(e) => set('low_stock_threshold', e.target.value)} /></Field>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="font-extrabold">Visibility</h3>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => set('status', e.target.value)}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published (live in store)</option>
                <option value="archived">Archived</option>
              </Select>
            </Field>
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
              <input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} className="h-5 w-5 accent-violet-600" />
              Featured product (highlighted in store)
            </label>
          </Card>

          <div className="flex gap-2">
            <Button type="submit" className="flex-1" size="lg" loading={save.isPending}>{editingId ? 'Save changes' : 'Create product'}</Button>
            <Button type="button" variant="outline" size="lg" onClick={() => navigate('/app/products')}>Cancel</Button>
          </div>
        </div>
      </form>
    </div>
  );
}
