import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle, Bot, CheckCircle2, Copy, Info, Languages, Search, Send, Sparkles, Wand2,
} from 'lucide-react';
import { AiApi, ProductApi } from '../../api/client';
import type { Generation } from '../../api/types';
import { useCurrentShop } from '../../lib/hooks';
import { cn, errMsg, fmtDateTime, fmtMoney } from '../../lib/utils';
import { toast } from '../../store/ui';
import {
  Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader,
  ProductThumb, Select, SkeletonRows, StatCard, Textarea,
} from '../../components/ui';
import { ShopGate } from '../../components/shared';

const LANGUAGES = ['English', 'Urdu', 'Roman Urdu'];
const TONES = [
  { value: 'professional', label: 'Professional' },
  { value: 'playful', label: 'Playful' },
  { value: 'luxe', label: 'Luxe' },
  { value: 'friendly', label: 'Friendly' },
];
const APPLY_FIELDS = [
  { value: 'title', label: 'Title' },
  { value: 'short_description', label: 'Short description' },
  { value: 'description', label: 'Full description' },
  { value: 'seo_title', label: 'SEO title' },
  { value: 'seo_description', label: 'SEO description' },
  { value: 'tags', label: 'Tags' },
];

async function copyText(text: string, label: string) {
  try { await navigator.clipboard.writeText(text); toast(`${label} copied`); }
  catch { toast('Copy failed — select and copy manually', 'error'); }
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  return (
    <button type="button" onClick={() => copyText(text, label)} aria-label={`Copy ${label}`}
      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800">
      <Copy className="h-4 w-4" />
    </button>
  );
}

export function GenerationResult({ gen, shopId }: { gen: Generation; shopId: number }) {
  const qc = useQueryClient();
  const [applyOpen, setApplyOpen] = useState(false);
  const [productId, setProductId] = useState(gen.product_id ? String(gen.product_id) : '');
  const [fields, setFields] = useState<string[]>(APPLY_FIELDS.map((f) => f.value));
  const products = useQuery({
    queryKey: ['products', shopId, 'picker'],
    queryFn: () => ProductApi.list(shopId, { page: 1, page_size: 100, sort: 'title' }),
    enabled: applyOpen && !!shopId,
  });

  const apply = useMutation({
    mutationFn: () => AiApi.apply(shopId, gen.id, Number(productId), fields),
    onSuccess: (p) => {
      toast(`AI content applied to "${p.title}". Review it in Products before publishing.`);
      setApplyOpen(false);
      qc.invalidateQueries({ queryKey: ['products', shopId] });
      qc.invalidateQueries({ queryKey: ['ai-generations', shopId] });
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const o = gen.output;
  const fullText = [o.title, o.short_description, o.description, ...(o.bullets || []).map((b) => `• ${b}`)].join('\n\n');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge color={gen.mode === 'openai' ? 'violet' : 'blue'}>{gen.mode === 'openai' ? 'AI model' : 'Local engine'}</Badge>
        <Badge color={gen.status === 'applied' ? 'green' : 'amber'}>{gen.status}</Badge>
        <span className="text-xs text-slate-500 dark:text-slate-400">{fmtDateTime(gen.created_at)}</span>
        <span className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={() => copyText(fullText, 'Full listing')}><Copy className="h-3.5 w-3.5" /> Copy all</Button>
          <Button size="sm" onClick={() => setApplyOpen(true)}><CheckCircle2 className="h-3.5 w-3.5" /> Apply to product</Button>
        </span>
      </div>

      <div className="rounded-2xl border border-brand-100 bg-brand-50/50 p-4 dark:border-brand-900/50 dark:bg-brand-950/20">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Title</p>
          <CopyBtn text={o.title} label="Title" />
        </div>
        <p className="mt-1 font-extrabold leading-snug">{o.title}</p>
      </div>

      {([
        ['Short description', o.short_description],
        ['Full description', o.description],
      ] as [string, string][]).map(([label, text]) => (
        <div key={label}>
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
            <CopyBtn text={text} label={label} />
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">{text}</p>
        </div>
      ))}

      {(o.bullets || []).length > 0 && (
        <div>
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Bullet points</p>
            <CopyBtn text={o.bullets.map((b) => `• ${b}`).join('\n')} label="Bullets" />
          </div>
          <ul className="mt-1.5 list-inside list-disc space-y-1 text-sm text-slate-700 dark:text-slate-200">
            {o.bullets.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        </div>
      )}

      <div className="grid gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">SEO title</p>
            <CopyBtn text={o.seo_title} label="SEO title" />
          </div>
          <p className="mt-1 text-sm font-semibold">{o.seo_title}</p>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">SEO description</p>
            <CopyBtn text={o.seo_description} label="SEO description" />
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{o.seo_description}</p>
        </div>
      </div>

      {(o.tags || []).length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Tags</span>
          {o.tags.map((t) => <Badge key={t} color="violet">{t}</Badge>)}
          <CopyBtn text={o.tags.join(', ')} label="Tags" />
        </div>
      )}

      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title="Apply AI content to a product">
        <div className="space-y-4">
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
            This updates only the fields you tick below. Price, stock and publish status are never changed by AI — you stay in control.
          </p>
          <Field label="Product">
            <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">Choose a product…</option>
              {(products.data?.items || []).map((p) => <option key={p.id} value={p.id}>{p.title} ({p.status})</option>)}
            </Select>
          </Field>
          <div>
            <p className="label">Fields to apply</p>
            <div className="grid grid-cols-2 gap-2">
              {APPLY_FIELDS.map((f) => (
                <label key={f.value} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium dark:border-slate-700">
                  <input type="checkbox" checked={fields.includes(f.value)}
                    onChange={(e) => setFields(e.target.checked ? [...fields, f.value] : fields.filter((x) => x !== f.value))}
                    className="h-4 w-4 accent-violet-600" />
                  {f.label}
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
            <Button loading={apply.isPending} disabled={!productId || fields.length === 0} onClick={() => apply.mutate()}>
              <CheckCircle2 className="h-4 w-4" /> Approve &amp; apply
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- AI Studio ---------------- */

export function AiStudioPage() {
  return <ShopGate><AiStudioInner /></ShopGate>;
}

function AiStudioInner() {
  const { shop, shopId } = useCurrentShop();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    product_id: '', name: '', category: '', features: '', materials: '',
    audience: shop?.brand_audience || '', language: 'English', tone: shop?.brand_tone || 'professional', keywords: '',
  });
  const [result, setResult] = useState<Generation | null>(null);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const products = useQuery({
    queryKey: ['products', shopId, 'picker'],
    queryFn: () => ProductApi.list(shopId, { page: 1, page_size: 100, sort: 'title' }),
    enabled: !!shopId,
  });
  const history = useQuery({ queryKey: ['ai-generations', shopId], queryFn: () => AiApi.generations(shopId), enabled: !!shopId });

  const generate = useMutation({
    mutationFn: () => AiApi.generate(shopId, {
      product_id: form.product_id ? Number(form.product_id) : undefined,
      name: form.name.trim(),
      category: form.category || undefined,
      features: form.features.split(/[\n,]/).map((s) => s.trim()).filter(Boolean),
      materials: form.materials || undefined,
      audience: form.audience || undefined,
      language: form.language,
      tone: form.tone,
      keywords: form.keywords.split(',').map((s) => s.trim()).filter(Boolean),
    }),
    onSuccess: (gen) => {
      setResult(gen);
      toast('AI draft generated — review it before applying');
      qc.invalidateQueries({ queryKey: ['ai-generations', shopId] });
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const pickProduct = (pid: string) => {
    set('product_id', pid);
    const p = (products.data?.items || []).find((x) => String(x.id) === pid);
    if (p) {
      setForm((f) => ({ ...f, product_id: pid, name: p.title, category: p.category_name || f.category }));
    }
  };

  return (
    <div className="animate-fadeUp">
      <PageHeader title="AI Content Studio" subtitle="Turn a few product details into a complete, ready-to-review listing." />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <form onSubmit={(e) => { e.preventDefault(); generate.mutate(); }} className="space-y-4">
            <Field label="Start from an existing product (optional)">
              <Select value={form.product_id} onChange={(e) => pickProduct(e.target.value)}>
                <option value="">New product idea…</option>
                {(products.data?.items || []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Select>
            </Field>
            <Field label="Product name *"><Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Hand-embroidered cotton kurta" required /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category"><Input value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="e.g. Men's Fashion" /></Field>
              <Field label="Materials"><Input value={form.materials} onChange={(e) => set('materials', e.target.value)} placeholder="e.g. 100% cotton" /></Field>
            </div>
            <Field label="Key features" hint="One per line, or comma separated.">
              <Textarea rows={3} value={form.features} onChange={(e) => set('features', e.target.value)} placeholder={'Breathable fabric\nHand-embroidered neckline\nPerfect for summer'} />
            </Field>
            <Field label="Target audience"><Input value={form.audience} onChange={(e) => set('audience', e.target.value)} placeholder="e.g. Young professionals, gift buyers…" /></Field>
            <Field label="Keywords" hint="Comma separated — woven into the copy and tags.">
              <Input value={form.keywords} onChange={(e) => set('keywords', e.target.value)} placeholder="cotton kurta, summer wear, eid collection" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Language">
                <Select value={form.language} onChange={(e) => set('language', e.target.value)}>
                  {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
                </Select>
              </Field>
              <Field label="Tone">
                <Select value={form.tone} onChange={(e) => set('tone', e.target.value)}>
                  {TONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </Field>
            </div>
            <Button type="submit" className="w-full" size="lg" loading={generate.isPending}>
              <Wand2 className="h-5 w-5" /> Generate listing
            </Button>
            <p className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              AI drafts are never published automatically. You review, edit and explicitly apply the fields you approve.
            </p>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="mb-4 flex items-center gap-2 font-extrabold"><Sparkles className="h-5 w-5 text-brand-600" /> Generated listing</h3>
            {generate.isPending ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm font-semibold text-brand-600"><Bot className="h-5 w-5 animate-bounce" /> Writing your listing…</div>
                <SkeletonRows n={4} />
              </div>
            ) : result ? (
              <GenerationResult gen={result} shopId={shopId} />
            ) : (
              <EmptyState title="Your AI draft will appear here" message="Fill in the product details on the left and hit Generate. You'll get a title, descriptions, bullets, SEO and tags." />
            )}
          </Card>

          <Card className="p-6">
            <h3 className="mb-4 font-extrabold">Recent generations</h3>
            {history.isLoading ? <SkeletonRows n={3} /> : history.error ? (
              <ErrorState error={history.error} onRetry={() => history.refetch()} />
            ) : (history.data || []).length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No generations yet. Your AI drafts will be saved here.</p>
            ) : (
              <div className="space-y-2">
                {(history.data || []).slice(0, 8).map((g) => (
                  <button key={g.id} onClick={() => setResult(g)}
                    className={cn('flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition hover:border-brand-300 hover:bg-brand-50/50 dark:hover:bg-brand-950/20',
                      result?.id === g.id ? 'border-brand-400 bg-brand-50 dark:border-brand-700 dark:bg-brand-950/30' : 'border-slate-200 dark:border-slate-700')}>
                    <Sparkles className="h-4 w-4 shrink-0 text-brand-600" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{g.output?.title || 'Untitled draft'}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{fmtDateTime(g.created_at)} · {g.mode === 'openai' ? 'AI model' : 'Local engine'}</span>
                    </span>
                    <Badge color={g.status === 'applied' ? 'green' : 'amber'}>{g.status}</Badge>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Bulk AI ---------------- */

export function BulkAiPage() {
  return <ShopGate><BulkAiInner /></ShopGate>;
}

function BulkAiInner() {
  const { shop, shopId } = useCurrentShop();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const [language, setLanguage] = useState('English');
  const [tone, setTone] = useState(shop?.brand_tone || 'professional');
  const [drafts, setDrafts] = useState<Generation[]>([]);
  const [appliedIds, setAppliedIds] = useState<number[]>([]);

  const products = useQuery({
    queryKey: ['products', shopId, 'bulk'],
    queryFn: () => ProductApi.list(shopId, { page: 1, page_size: 100, sort: 'title' }),
    enabled: !!shopId,
  });
  const items = useMemo(
    () => (products.data?.items || []).filter((p) => p.title.toLowerCase().includes(search.toLowerCase())),
    [products.data, search],
  );

  const generate = useMutation({
    mutationFn: () => AiApi.bulk(shopId, selected, language, tone),
    onSuccess: (res) => {
      setDrafts(res.generations);
      setAppliedIds([]);
      toast(`Generated ${res.generations.length} draft(s) — review before applying`);
      qc.invalidateQueries({ queryKey: ['ai-generations', shopId] });
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const applyOne = async (gen: Generation) => {
    if (!gen.product_id) return;
    await AiApi.apply(shopId, gen.id, gen.product_id, APPLY_FIELDS.map((f) => f.value));
    setAppliedIds((ids) => [...ids, gen.id]);
  };
  const applyAll = useMutation({
    mutationFn: async () => {
      for (const gen of drafts) {
        if (!appliedIds.includes(gen.id)) await applyOne(gen);
      }
    },
    onSuccess: () => { toast('All drafts applied. Review products before publishing.'); qc.invalidateQueries({ queryKey: ['products', shopId] }); },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="animate-fadeUp">
      <PageHeader title="Bulk AI Generator" subtitle="Generate fresh listings for many products at once, then approve them one by one or all together." />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <span className="text-sm font-semibold">{selected.length} selected</span>
            <Button size="sm" variant="outline" onClick={() => setSelected(items.map((p) => p.id))}>Select all shown</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
          </div>
          {products.isLoading ? <SkeletonRows /> : products.error ? (
            <ErrorState error={products.error} onRetry={() => products.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState title="No products" message="Add products first, then generate AI listings for them in bulk."
              action={<Link to="/app/products/new"><Button>Add product</Button></Link>} />
          ) : (
            <div className="max-h-[560px] overflow-y-auto">
              <table className="w-full">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((p) => (
                    <tr key={p.id} className={cn('cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/50', selected.includes(p.id) && 'bg-brand-50/70 dark:bg-brand-950/20')} onClick={() => toggle(p.id)}>
                      <td className="td w-10"><input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} onClick={(e) => e.stopPropagation()} className="h-4 w-4 accent-violet-600" aria-label={`Select ${p.title}`} /></td>
                      <td className="td">
                        <div className="flex items-center gap-3">
                          <ProductThumb url={p.images[0]?.url} title={p.title} className="h-11 w-11 shrink-0 rounded-xl" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{p.title}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{p.category_name || 'No category'} · {p.status}</p>
                          </div>
                        </div>
                      </td>
                      <td className="td text-right font-semibold">{fmtMoney(p.price, shop?.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="space-y-4 p-6">
          <h3 className="flex items-center gap-2 font-extrabold"><Languages className="h-5 w-5 text-brand-600" /> Generation settings</h3>
          <Field label="Language">
            <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Tone / brand voice" hint={shop?.brand_tone ? `Your shop's saved brand tone is "${shop.brand_tone}".` : 'Set a default brand tone in Shop Builder.'}>
            <Select value={tone} onChange={(e) => setTone(e.target.value)}>
              {TONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </Field>
          {shop?.brand_audience && <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800/60"><strong>Brand audience:</strong> {shop.brand_audience}</p>}
          <Button className="w-full" size="lg" loading={generate.isPending} disabled={selected.length === 0} onClick={() => generate.mutate()}>
            <Wand2 className="h-5 w-5" /> Generate {selected.length || ''} draft{selected.length === 1 ? '' : 's'}
          </Button>
          <p className="text-xs text-slate-500 dark:text-slate-400">Drafts never overwrite your products until you approve and apply them below.</p>
        </Card>
      </div>

      {drafts.length > 0 && (
        <div className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold">Review drafts ({drafts.length})</h2>
            <Button loading={applyAll.isPending} disabled={appliedIds.length === drafts.length} onClick={() => applyAll.mutate()}>
              <CheckCircle2 className="h-4 w-4" /> Apply all remaining
            </Button>
          </div>
          <div className="space-y-5">
            {drafts.map((gen) => (
              <Card key={gen.id} className={cn('p-6', appliedIds.includes(gen.id) && 'border-emerald-300 dark:border-emerald-800')}>
                {appliedIds.includes(gen.id) && <Badge color="green" className="mb-3"><CheckCircle2 className="h-3.5 w-3.5" /> Applied</Badge>}
                <GenerationResult gen={gen} shopId={shopId} />
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- AI Assistant ---------------- */

export function AiAssistantPage() {
  return <ShopGate><AiAssistantInner /></ShopGate>;
}

function AiAssistantInner() {
  const { shop, shopId } = useCurrentShop();
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState<{ role: 'user' | 'ai'; text: string; mode?: string }[]>([]);
  const insights = useQuery({ queryKey: ['ai-insights', shopId], queryFn: () => AiApi.insights(shopId), enabled: !!shopId });

  const ask = useMutation({
    mutationFn: (q: string) => AiApi.ask(shopId, q),
    onSuccess: (res) => setChat((c) => [...c, { role: 'ai', text: res.answer, mode: res.mode }]),
    onError: (e) => setChat((c) => [...c, { role: 'ai', text: errMsg(e, 'Sorry, I could not answer that right now.') }]),
  });

  const submit = (q: string) => {
    const text = q.trim();
    if (!text || ask.isPending) return;
    setChat((c) => [...c, { role: 'user', text }]);
    setQuestion('');
    ask.mutate(text);
  };

  const s = insights.data?.summary;
  const severityIcon = (sev: string) =>
    sev === 'warning' ? <AlertTriangle className="h-5 w-5 text-amber-500" />
      : sev === 'success' ? <CheckCircle2 className="h-5 w-5 text-emerald-500" />
        : <Info className="h-5 w-5 text-blue-500" />;

  return (
    <div className="animate-fadeUp">
      <PageHeader title="AI Assistant" subtitle={`Data-backed insights for ${shop?.name || 'your shop'} — and answers about your store.`} />
      {insights.isLoading ? <SkeletonRows n={4} /> : insights.error ? (
        <ErrorState error={insights.error} onRetry={() => insights.refetch()} />
      ) : s ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Revenue (30 days)" value={fmtMoney(s.revenue_30d, shop?.currency)} icon={<Sparkles className="h-5 w-5" />} />
            <StatCard label="Orders (30 days)" value={s.orders_30d} icon={<Bot className="h-5 w-5" />} accent="bg-gradient-to-br from-indigo-500 to-blue-600" />
            <StatCard label="Low-stock products" value={s.low_stock} icon={<AlertTriangle className="h-5 w-5" />} accent="bg-gradient-to-br from-amber-500 to-orange-600" hint="Restock before they sell out" />
            <StatCard label="Draft products" value={s.draft_products} icon={<Wand2 className="h-5 w-5" />} accent="bg-gradient-to-br from-pink-500 to-rose-600" hint={`${s.missing_images} missing images · ${s.missing_seo} missing SEO`} />
          </div>

          <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
            <div className="space-y-4">
              <h3 className="font-extrabold">Insights for your shop</h3>
              {(insights.data?.insights || []).length === 0 ? (
                <Card><EmptyState title="All looking good" message="No issues detected right now. Keep adding products and sharing your store." /></Card>
              ) : (insights.data?.insights || []).map((ins, i) => (
                <Card key={i} className="p-5">
                  <div className="flex gap-3">
                    <span className="shrink-0">{severityIcon(ins.severity)}</span>
                    <div>
                      <p className="font-bold">{ins.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{ins.detail}</p>
                      {ins.action && <p className="mt-2 text-sm font-semibold text-brand-600">{ins.action}</p>}
                    </div>
                  </div>
                </Card>
              ))}
              <div className="flex flex-wrap gap-2">
                <Link to="/app/bulk-ai"><Button variant="outline" size="sm"><Wand2 className="h-4 w-4" /> Fix listings with Bulk AI</Button></Link>
                <Link to="/app/inventory"><Button variant="outline" size="sm">Check inventory</Button></Link>
                <Link to="/app/analytics"><Button variant="outline" size="sm">View analytics</Button></Link>
              </div>
            </div>

            <Card className="flex max-h-[720px] flex-col p-0">
              <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <span className="rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 p-2 text-white"><Bot className="h-5 w-5" /></span>
                <div>
                  <p className="font-extrabold">Ask about your store</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Answers use your real shop data.</p>
                </div>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {chat.length === 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Try asking:</p>
                    {['How are my sales this month?', 'Which products need attention?', 'How can I increase orders?', 'What should I restock first?'].map((q) => (
                      <button key={q} onClick={() => submit(q)} className="block w-full rounded-xl border border-slate-200 px-4 py-2.5 text-left text-sm font-medium transition hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:hover:bg-brand-950/30">{q}</button>
                    ))}
                  </div>
                )}
                {chat.map((m, i) => (
                  <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                    <div className={cn('max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed',
                      m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100')}>
                      {m.text}
                      {m.mode && <span className="mt-2 block text-[11px] font-semibold uppercase tracking-wide opacity-60">{m.mode === 'openai' ? 'AI model' : 'Local engine'}</span>}
                    </div>
                  </div>
                ))}
                {ask.isPending && <p className="flex items-center gap-2 text-sm font-medium text-brand-600"><Bot className="h-4 w-4 animate-bounce" /> Thinking…</p>}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); submit(question); }} className="flex gap-2 border-t border-slate-200 p-4 dark:border-slate-800">
                <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about sales, stock, products…" />
                <Button type="submit" loading={ask.isPending} aria-label="Send question"><Send className="h-4 w-4" /></Button>
              </form>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
