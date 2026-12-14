import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, Outlet, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight, Eye, Heart, Home, LogIn, Minus, PackageSearch, Phone, Plus, Search, ShieldCheck,
  ShoppingBag, ShoppingCart, Star, Trash2, Truck, User, X, Zap,
} from 'lucide-react';
import { StoreApi } from '../../api/client';
import type { Product, Shop } from '../../api/types';
import { useAuth } from '../../store/auth';
import { cartCount, cartSubtotal, EMPTY_CART, EMPTY_WISH, useCart } from '../../store/cart';
import { toast } from '../../store/ui';
import { cn, errMsg, fmtDate, fmtMoney, resolveUrl, titleCase } from '../../lib/utils';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Pagination, Select, Skeleton, SkeletonRows, Stars, Textarea } from '../../components/ui';

export interface StoreContext { shop: Shop; openCart: () => void }
export const useStore = () => useOutletContext<StoreContext>();

export function useStoreShop(slug: string) {
  return useQuery({ queryKey: ['store', slug], queryFn: () => StoreApi.shop(slug), retry: 1 });
}

const primaryBtn = 'text-white shadow-lg transition hover:opacity-90';
const primaryStyle = { background: 'var(--shop-primary)' } as CSSProperties;

/* ---------------- Layout ---------------- */

export function StoreLayout() {
  const { slug = '' } = useParams();
  const shopQuery = useStoreShop(slug);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const items = useCart((s) => s.carts[slug] || EMPTY_CART);
  const wish = useCart((s) => s.wishlist[slug] || EMPTY_WISH);
  const count = cartCount(items);

  if (shopQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10">
        <Skeleton className="h-14" /><Skeleton className="h-72" /><SkeletonRows n={3} />
      </div>
    );
  }
  if (shopQuery.error || !shopQuery.data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-rose-50 text-rose-500 dark:bg-rose-900/20"><PackageSearch className="h-10 w-10" /></div>
        <h1 className="mt-6 text-3xl font-black">Store not found</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">This shop may have been suspended, renamed or never existed. Check the link and try again.</p>
        <p className="mt-2 text-sm text-slate-400">{errMsg(shopQuery.error)}</p>
        <Link to="/" className="mt-6 inline-block"><Button>Go to SellGenius AI home</Button></Link>
      </div>
    );
  }

  const shop = shopQuery.data;
  const vars = {
    '--shop-primary': shop.primary_color || '#7c3aed',
    '--shop-accent': shop.accent_color || '#db2777',
  } as CSSProperties;

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/store/${slug}${searchText.trim() ? `?search=${encodeURIComponent(searchText.trim())}` : ''}`);
  };

  return (
    <div style={vars} className="min-h-screen bg-slate-50 pb-20 dark:bg-slate-950 md:pb-0">
      {shop.announcement && (
        <div className="px-4 py-2.5 text-center text-sm font-bold text-white" style={{ background: 'linear-gradient(90deg, var(--shop-primary), var(--shop-accent))' }}>
          {shop.announcement}
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
          <Link to={`/store/${slug}`} className="flex shrink-0 items-center gap-2.5">
            {shop.logo_url
              ? <img src={resolveUrl(shop.logo_url)} alt={shop.name} className="h-10 max-w-[170px] object-contain" />
              : <span className="flex h-10 w-10 items-center justify-center rounded-xl text-lg font-black text-white" style={primaryStyle}>{shop.name.slice(0, 1).toUpperCase()}</span>}
            {!shop.logo_url && <span className="hidden text-lg font-extrabold tracking-tight sm:block">{shop.name}</span>}
          </Link>
          <form onSubmit={submitSearch} className="relative mx-auto w-full max-w-xl flex-1">
            <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <Input className="rounded-full py-2.5 pl-10 pr-4" placeholder={`Search ${shop.name}…`} value={searchText} onChange={(e) => setSearchText(e.target.value)} aria-label="Search products" />
          </form>
          <nav className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Link to={`/store/${slug}/track`} className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:block">Track order</Link>
            <Link to={`/store/${slug}/wishlist`} aria-label="Wishlist" className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
              <Heart className="h-5 w-5" />
              {wish.length > 0 && <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style={{ background: 'var(--shop-accent)' }}>{wish.length}</span>}
            </Link>
            <button onClick={() => setCartOpen(true)} aria-label="Open cart" className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
              <ShoppingCart className="h-5 w-5" />
              {count > 0 && <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style={primaryStyle}>{count}</span>}
            </button>
            {user ? (
              <Link to={user.role === 'platform_admin' ? '/admin' : user.role === 'merchant' ? '/app' : '/'} aria-label="My account"
                className="flex items-center gap-2 rounded-xl p-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
                <span className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white" style={primaryStyle}>{user.name.slice(0, 1).toUpperCase()}</span>
                <span className="hidden xl:block">{user.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <Link to="/login" className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
                <LogIn className="h-4 w-4" /> <span className="hidden sm:inline">Log in</span>
              </Link>
            )}
          </nav>
        </div>
        <nav className="mx-auto hidden max-w-7xl gap-1 overflow-x-auto px-4 pb-2.5 sm:px-6 md:flex">
          <Link to={`/store/${slug}`} className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">All products</Link>
          {(shop.categories || []).filter((c) => c.is_active).map((c) => (
            <Link key={c.id} to={`/store/${slug}?category=${c.slug}`} className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">{c.name}</Link>
          ))}
          <Link to={`/store/${slug}/about`} className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">About</Link>
          <Link to={`/store/${slug}/contact`} className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Contact</Link>
        </nav>
      </header>

      <main>
        <Outlet context={{ shop, openCart: () => setCartOpen(true) } satisfies StoreContext} />
      </main>

      <footer className="mt-16 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
          <div>
            {shop.logo_url
              ? <img src={resolveUrl(shop.logo_url)} alt={shop.name} className="h-10 max-w-[180px] object-contain" />
              : <p className="text-lg font-extrabold" style={{ color: 'var(--shop-primary)' }}>{shop.name}</p>}
            <p className="mt-3 line-clamp-3 text-sm text-slate-600 dark:text-slate-300">{shop.about || `Welcome to ${shop.name}. Quality products, honest prices, delivered to your door.`}</p>
          </div>
          <div>
            <h4 className="font-extrabold">Shop</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <li><Link to={`/store/${slug}`} className="hover:underline">All products</Link></li>
              {(shop.categories || []).filter((c) => c.is_active).slice(0, 4).map((c) => (
                <li key={c.id}><Link to={`/store/${slug}?category=${c.slug}`} className="hover:underline">{c.name}</Link></li>
              ))}
              <li><Link to={`/store/${slug}/wishlist`} className="hover:underline">Wishlist</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-extrabold">Help</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <li><Link to={`/store/${slug}/track`} className="hover:underline">Track your order</Link></li>
              <li><Link to={`/store/${slug}/shipping`} className="hover:underline">Shipping &amp; returns</Link></li>
              <li><Link to={`/store/${slug}/about`} className="hover:underline">About us</Link></li>
              <li><Link to={`/store/${slug}/contact`} className="hover:underline">Contact us</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-extrabold">Contact</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {shop.contact_phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4" /> {shop.contact_phone}</li>}
              {shop.contact_email && <li>{shop.contact_email}</li>}
              {shop.address && <li>{shop.address}</li>}
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-200 py-5 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          © {new Date().getFullYear()} {shop.name} · Powered by <Link to="/" className="font-bold text-brand-600 hover:underline">SellGenius AI</Link>
        </div>
      </footer>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
        {[
          { to: `/store/${slug}`, label: 'Home', icon: <Home className="h-5 w-5" /> },
          { to: `/store/${slug}/wishlist`, label: 'Wishlist', icon: <Heart className="h-5 w-5" /> },
          { to: `/store/${slug}/cart`, label: `Cart${count ? ` (${count})` : ''}`, icon: <ShoppingCart className="h-5 w-5" /> },
          { to: `/store/${slug}/track`, label: 'Track', icon: <Truck className="h-5 w-5" /> },
          { to: user ? '/app' : '/login', label: user ? 'Account' : 'Log in', icon: <User className="h-5 w-5" /> },
        ].map((item) => (
          <Link key={item.label} to={item.to} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {item.icon}{item.label}
          </Link>
        ))}
      </nav>

      <CartDrawer slug={slug} shop={shop} open={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}

export function CartDrawer({ slug, shop, open, onClose }: { slug: string; shop: Shop; open: boolean; onClose: () => void }) {
  const items = useCart((s) => s.carts[slug] || EMPTY_CART);
  const { setQty, remove } = useCart();
  const navigate = useNavigate();
  if (!open) return null;
  const subtotal = cartSubtotal(items);

  return (
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl animate-slideIn dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><ShoppingBag className="h-5 w-5" style={{ color: 'var(--shop-primary)' }} /> Your cart ({cartCount(items)})</h2>
          <button onClick={onClose} aria-label="Close cart" className="rounded-full p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <EmptyState title="Your cart is empty" message="Browse the store and add something you love."
              action={<Button onClick={onClose} style={primaryStyle} className={primaryBtn}>Start shopping</Button>} />
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div key={`${item.product_id}:${item.variant_id ?? ''}`} className="flex gap-3">
                  {item.image_url
                    ? <img src={resolveUrl(item.image_url)} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
                    : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-slate-100 font-black dark:bg-slate-800">{item.title.slice(0, 1)}</div>}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{item.title}</p>
                    {item.variant_name && <p className="text-xs text-slate-500 dark:text-slate-400">{item.variant_name}</p>}
                    <p className="mt-0.5 font-extrabold" style={{ color: 'var(--shop-primary)' }}>{fmtMoney(item.price, shop.currency)}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex items-center rounded-full border border-slate-300 dark:border-slate-700">
                        <button aria-label="Decrease quantity" className="p-1.5 px-2" onClick={() => setQty(slug, item.product_id, item.variant_id, item.quantity - 1)}><Minus className="h-3.5 w-3.5" /></button>
                        <span className="min-w-6 text-center text-sm font-bold">{item.quantity}</span>
                        <button aria-label="Increase quantity" className="p-1.5 px-2" onClick={() => setQty(slug, item.product_id, item.variant_id, item.quantity + 1)}><Plus className="h-3.5 w-3.5" /></button>
                      </div>
                      <button aria-label="Remove item" className="rounded-full p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20" onClick={() => remove(slug, item.product_id, item.variant_id)}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <strong className="text-sm">{fmtMoney(item.price * item.quantity, shop.currency)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
        {items.length > 0 && (
          <div className="border-t border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="mb-1 flex justify-between text-sm"><span className="text-slate-500 dark:text-slate-400">Subtotal</span><strong>{fmtMoney(subtotal, shop.currency)}</strong></div>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">Shipping, tax and discounts calculated at checkout.</p>
            <Button className={cn('w-full', primaryBtn)} size="lg" style={primaryStyle}
              onClick={() => { onClose(); navigate(`/store/${slug}/checkout`); }}>
              Checkout <ArrowRight className="h-5 w-5" />
            </Button>
            <button className="mt-2 w-full py-2 text-sm font-semibold text-slate-500 hover:underline" onClick={() => { onClose(); navigate(`/store/${slug}/cart`); }}>View full cart</button>
          </div>
        )}
      </aside>
    </div>
  );
}

/* ---------------- Product card ---------------- */

export function ProductCard({ product, shop }: { product: Product; shop: Shop }) {
  const { openCart } = useStore();
  const navigate = useNavigate();
  const add = useCart((s) => s.add);
  const toggleWish = useCart((s) => s.toggleWish);
  const wished = useCart((s) => (s.wishlist[shop.slug] || EMPTY_WISH).includes(product.id));
  const discount = product.compare_at_price && product.compare_at_price > product.price
    ? Math.round((1 - product.price / product.compare_at_price) * 100) : 0;
  const out = product.stock_quantity <= 0;

  const addToCart = () => {
    if ((product.variants || []).length > 0) { navigate(`/store/${shop.slug}/product/${product.slug}`); return; }
    add(shop.slug, {
      product_id: product.id, title: product.title, slug: product.slug, price: product.price,
      image_url: product.images[0]?.url, quantity: 1, stock: product.stock_quantity,
    });
    toast(`Added "${product.title}" to cart`);
    openCart();
  };

  return (
    <Card className="group flex flex-col overflow-hidden rounded-3xl border-slate-200/80 shadow-sm transition duration-300 hover:-translate-y-1.5 hover:shadow-2xl dark:border-slate-800">
      <div className="relative">
        <Link to={`/store/${shop.slug}/product/${product.slug}`}>
          {product.images[0]?.url
            ? <img src={resolveUrl(product.images[0].url)} alt={product.title} className="aspect-[4/5] w-full object-cover transition duration-700 ease-out group-hover:scale-110" loading="lazy" />
            : <div className="flex aspect-[4/5] w-full items-center justify-center text-5xl font-black text-white" style={{ background: 'linear-gradient(135deg, var(--shop-primary), var(--shop-accent))' }}>{product.title.slice(0, 1)}</div>}
        </Link>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/45 to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
        <Link
          to={`/store/${shop.slug}/product/${product.slug}`}
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 translate-y-2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/95 px-4 py-2 text-xs font-black text-slate-900 opacity-0 shadow-xl backdrop-blur transition duration-300 hover:bg-white group-hover:translate-y-0 group-hover:opacity-100"
        >
          <Eye className="h-4 w-4" /> Quick view
        </Link>
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {discount > 0 && <span className="rounded-full px-2.5 py-1 text-xs font-black text-white shadow-lg" style={{ background: 'var(--shop-accent)' }}>-{discount}% OFF</span>}
          {product.featured && <span className="flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-black text-amber-950 shadow-lg"><Star className="h-3 w-3 fill-amber-950" /> Featured</span>}
          {out && <span className="rounded-full bg-slate-900/85 px-2.5 py-1 text-xs font-black text-white">Sold out</span>}
          {!out && product.stock_quantity <= 5 && <span className="rounded-full bg-rose-600 px-2.5 py-1 text-xs font-black text-white shadow-lg">Only {product.stock_quantity} left</span>}
        </div>
        <button
          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={() => { toggleWish(shop.slug, product.id); toast(wished ? 'Removed from wishlist' : 'Saved to wishlist', 'info'); }}
          className="absolute right-3 top-3 rounded-full bg-white/95 p-2.5 shadow-lg backdrop-blur transition hover:scale-110 dark:bg-slate-900/95"
        >
          <Heart className={cn('h-5 w-5', wished ? 'fill-rose-500 text-rose-500' : 'text-slate-500')} />
        </button>
      </div>
      <div className="flex flex-1 flex-col p-4">
        {product.category_name && <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--shop-accent)' }}>{product.category_name}</p>}
        <Link to={`/store/${shop.slug}/product/${product.slug}`} className="mt-1 line-clamp-2 font-bold leading-snug hover:underline">{product.title}</Link>
        {product.rating_count > 0 && (
          <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 dark:bg-amber-900/20 dark:text-amber-300"><Stars value={product.rating_avg} /> {product.rating_avg.toFixed(1)} <span className="font-medium text-slate-400">({product.rating_count} reviews)</span></p>
        )}
        <div className="mt-auto pt-3">
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="text-xl font-black tracking-tight" style={{ color: 'var(--shop-primary)' }}>{fmtMoney(product.price, shop.currency)}</span>
            {discount > 0 && <><span className="text-sm text-slate-400 line-through">{fmtMoney(product.compare_at_price, shop.currency)}</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-black text-emerald-600 dark:bg-emerald-900/20">Save {fmtMoney((product.compare_at_price || 0) - product.price, shop.currency)}</span></>}
          </p>
          <Button className={cn('mt-3 w-full rounded-full py-3 font-black', primaryBtn)} style={primaryStyle} disabled={out} onClick={addToCart}>
            <ShoppingCart className="h-4 w-4" /> {out ? 'Sold out' : (product.variants || []).length > 0 ? 'Choose options' : 'Add to cart'}
          </Button>
        </div>
      </div>
    </Card>
  );
}

/* ---------------- Store home ---------------- */

export function StoreHomePage() {
  const { shop } = useStore();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const search = params.get('search') || '';
  const [sort, setSort] = useState('newest');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => { setPage(1); }, [category, search, sort]);

  const queryParams: Record<string, unknown> = { page, page_size: 24, sort };
  if (search) queryParams.search = search;
  if (category) queryParams.category = category;
  if (minPrice) queryParams.min_price = Number(minPrice);
  if (maxPrice) queryParams.max_price = Number(maxPrice);

  const products = useQuery({
    queryKey: ['store-products', shop.slug, queryParams],
    queryFn: () => StoreApi.products(shop.slug, queryParams),
  });
  const featuredQuery = useQuery({
    queryKey: ['store-featured', shop.slug],
    queryFn: () => StoreApi.products(shop.slug, { page: 1, page_size: 50, sort: 'newest' }),
    enabled: !search && !category,
  });
  const featured = useMemo(
    () => (featuredQuery.data?.items || []).filter((p) => p.featured).slice(0, 4),
    [featuredQuery.data],
  );

  const setCategory = (slug: string) => {
    const next = new URLSearchParams(params);
    if (slug) next.set('category', slug); else next.delete('category');
    setParams(next);
  };

  return (
    <div className="animate-fadeUp">
      {/* Hero */}
      {!search && !category && (
        <section className="relative overflow-hidden">
          <div className="relative isolate">
            {shop.banner_url
              ? <img src={resolveUrl(shop.banner_url)} alt={shop.name} className="absolute inset-0 -z-10 h-full w-full object-cover" />
              : <div className="absolute inset-0 -z-10" style={{ background: 'linear-gradient(120deg, var(--shop-primary), var(--shop-accent))' }} />}
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/80 via-slate-950/55 to-transparent" />
            <div className="mx-auto max-w-7xl px-4 py-16 text-white sm:px-6 sm:py-24 lg:py-28">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-black uppercase tracking-widest backdrop-blur">
                <Zap className="h-3.5 w-3.5" /> New season collection
              </span>
              <h1 className="mt-5 max-w-2xl text-4xl font-black leading-[1.05] tracking-tight drop-shadow sm:text-6xl">
                {shop.name}
              </h1>
              <p className="mt-4 max-w-xl text-base text-white/90 sm:text-lg">
                {shop.about || shop.category || 'Quality products, honest prices, delivered to your door.'}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a href="#products" className="inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-black text-white shadow-2xl transition hover:scale-[1.03]" style={primaryStyle}>
                  Shop Now <ArrowRight className="h-5 w-5" />
                </a>
                {shop.free_shipping_threshold ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 text-sm font-bold backdrop-blur">
                    <Truck className="h-4 w-4" /> Free delivery over {fmtMoney(shop.free_shipping_threshold, shop.currency)}
                  </span>
                ) : null}
              </div>
              <div className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
                {[
                  { value: `${featuredQuery.data?.total ?? 0}+`, label: 'Products in store' },
                  { value: '4.8/5', label: 'Customer rating' },
                  { value: 'COD', label: 'Cash on delivery' },
                ].map((s) => (
                  <div key={s.label}>
                    <p className="text-2xl font-black sm:text-3xl">{s.value}</p>
                    <p className="text-xs font-semibold uppercase tracking-wider text-white/75">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mx-auto grid max-w-7xl gap-3 px-4 py-6 sm:grid-cols-3 sm:px-6">
            {[
              { icon: <Truck className="h-5 w-5" />, title: shop.free_shipping_threshold ? `Free delivery over ${fmtMoney(shop.free_shipping_threshold, shop.currency)}` : 'Fast home delivery', text: `Standard ${fmtMoney(shop.shipping_fee, shop.currency)} · Express ${fmtMoney(shop.express_shipping_fee, shop.currency)}` },
              { icon: <ShieldCheck className="h-5 w-5" />, title: 'Pay your way', text: 'Card, cash on delivery, JazzCash or Easypaisa' },
              { icon: <Zap className="h-5 w-5" />, title: 'Easy order tracking', text: 'Track your order anytime with your order number' },
            ].map((b) => (
              <div key={b.title} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <span className="rounded-xl p-2.5 text-white" style={primaryStyle}>{b.icon}</span>
                <div><p className="font-bold">{b.title}</p><p className="text-sm text-slate-500 dark:text-slate-400">{b.text}</p></div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {featured.length > 0 && (
          <section className="py-6">
            <h2 className="mb-5 flex items-center gap-2 text-2xl font-extrabold"><Star className="h-6 w-6 fill-amber-400 text-amber-400" /> Featured products</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((p) => <ProductCard key={p.id} product={p} shop={shop} />)}
            </div>
          </section>
        )}

        <section id="products" className="scroll-mt-28 py-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold">
                {search ? `Results for "${search}"` : category ? titleCase(category) : 'All products'}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{products.data?.total ?? 0} product(s)</p>
            </div>
            <Select className="w-auto" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
              <option value="newest">Newest first</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="title">Name A–Z</option>
            </Select>
          </div>

          <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
            <button onClick={() => setCategory('')} className={cn('whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition', !category ? 'text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300')}
              style={!category ? primaryStyle : undefined}>All</button>
            {(shop.categories || []).filter((c) => c.is_active).map((c) => (
              <button key={c.id} onClick={() => setCategory(c.slug)}
                className={cn('whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition', category === c.slug ? 'text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300')}
                style={category === c.slug ? primaryStyle : undefined}>
                {c.name}
              </button>
            ))}
          </div>

          <Card className="mb-6 flex flex-wrap items-end gap-3 p-4">
            <Field label="Min price" className="w-36"><Input type="number" min={0} placeholder="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} /></Field>
            <Field label="Max price" className="w-36"><Input type="number" min={0} placeholder="Any" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} /></Field>
            {(minPrice || maxPrice || search || category) && (
              <Button variant="outline" onClick={() => { setMinPrice(''); setMaxPrice(''); setParams({}); }}>Clear filters</Button>
            )}
          </Card>

          {products.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-80" />)}
            </div>
          ) : products.error ? (
            <ErrorState error={products.error} onRetry={() => products.refetch()} />
          ) : (products.data?.items || []).length === 0 ? (
            <Card><EmptyState title="No products found" message="Try a different search, category or price range."
              action={<Button onClick={() => { setMinPrice(''); setMaxPrice(''); setParams({}); }} style={primaryStyle} className={primaryBtn}>Browse everything</Button>} /></Card>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {(products.data?.items || []).map((p) => <ProductCard key={p.id} product={p} shop={shop} />)}
              </div>
              {products.data && <Pagination page={page} total={products.data.total} pageSize={24} onPage={setPage} />}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------------- Product detail ---------------- */

export function StoreProductPage() {
  const { shop, openCart } = useStore();
  const { pslug = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);
  const add = useCart((s) => s.add);
  const toggleWish = useCart((s) => s.toggleWish);

  const product = useQuery({ queryKey: ['store-product', shop.slug, pslug], queryFn: () => StoreApi.product(shop.slug, pslug) });
  const reviews = useQuery({ queryKey: ['store-reviews', shop.slug, pslug], queryFn: () => StoreApi.reviews(shop.slug, pslug) });

  const [imageIdx, setImageIdx] = useState(0);
  const [variantId, setVariantId] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [reviewForm, setReviewForm] = useState({ name: user?.name || '', email: user?.email || '', rating: 5, comment: '' });

  const p = product.data;
  const wished = useCart((s) => (p ? (s.wishlist[shop.slug] || EMPTY_WISH).includes(p.id) : false));

  useEffect(() => { setImageIdx(0); setVariantId(null); setQty(1); }, [pslug]);
  useEffect(() => {
    if (p && (p.variants || []).length > 0 && variantId === null) setVariantId(p.variants[0].id ?? null);
  }, [p, variantId]);

  const submitReview = useMutation({
    mutationFn: () => StoreApi.addReview(shop.slug, pslug, {
      name: reviewForm.name.trim(), email: reviewForm.email.trim() || undefined,
      rating: reviewForm.rating, comment: reviewForm.comment.trim(),
    }),
    onSuccess: () => {
      toast('Thanks! Your review is live.');
      setReviewForm((f) => ({ ...f, comment: '', rating: 5 }));
      qc.invalidateQueries({ queryKey: ['store-reviews', shop.slug, pslug] });
      qc.invalidateQueries({ queryKey: ['store-product', shop.slug, pslug] });
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  if (product.isLoading) {
    return <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2"><Skeleton className="h-[480px]" /><SkeletonRows n={5} /></div>;
  }
  if (product.error || !p) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-black">Product not found</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">This product may have been removed or unpublished.</p>
        <Link to={`/store/${shop.slug}`} className="mt-6 inline-block"><Button style={primaryStyle} className={primaryBtn}>Back to store</Button></Link>
      </div>
    );
  }

  const variant = (p.variants || []).find((v) => v.id === variantId) || null;
  const unitPrice = p.price + (variant?.price_delta || 0);
  const stock = variant ? variant.stock_quantity : p.stock_quantity;
  const out = stock <= 0;
  const discount = p.compare_at_price && p.compare_at_price > p.price ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;

  const addToCart = (goCheckout = false) => {
    add(shop.slug, {
      product_id: p.id, variant_id: variant?.id ?? null, variant_name: variant?.name ?? null,
      title: p.title, slug: p.slug, price: unitPrice, image_url: p.images[0]?.url, quantity: qty, stock,
    });
    if (goCheckout) navigate(`/store/${shop.slug}/checkout`);
    else { toast(`Added "${p.title}" to cart`); openCart(); }
  };

  return (
    <div className="mx-auto max-w-7xl animate-fadeUp px-4 py-8 sm:px-6">
      <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
        <Link to={`/store/${shop.slug}`} className="font-semibold hover:underline">{shop.name}</Link>
        {p.category_name && <><span>/</span><span>{p.category_name}</span></>}
        <span>/</span><span className="font-semibold text-slate-800 dark:text-slate-100">{p.title}</span>
      </nav>

      <div className="grid items-start gap-10 lg:grid-cols-2">
        <div>
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {p.images[imageIdx]?.url
              ? <img src={resolveUrl(p.images[imageIdx].url)} alt={p.title} className="aspect-[4/3] w-full object-cover" />
              : <div className="flex aspect-[4/3] w-full items-center justify-center text-7xl font-black text-white" style={{ background: 'linear-gradient(135deg, var(--shop-primary), var(--shop-accent))' }}>{p.title.slice(0, 1)}</div>}
            {discount > 0 && <span className="absolute left-4 top-4 rounded-full px-3 py-1 text-sm font-black text-white" style={{ background: 'var(--shop-accent)' }}>-{discount}% OFF</span>}
          </div>
          {p.images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {p.images.map((img, i) => (
                <button key={img.id ?? i} onClick={() => setImageIdx(i)} aria-label={`View image ${i + 1}`}
                  className={cn('overflow-hidden rounded-2xl border-2 transition', i === imageIdx ? 'border-[var(--shop-primary)]' : 'border-transparent opacity-70 hover:opacity-100')}>
                  <img src={resolveUrl(img.url)} alt="" className="h-20 w-20 object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          {p.category_name && <p className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--shop-accent)' }}>{p.category_name}</p>}
          <h1 className="mt-1 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{p.title}</h1>
          {p.rating_count > 0 && (
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <Stars value={p.rating_avg} size={17} /> <strong className="text-slate-800 dark:text-slate-100">{p.rating_avg.toFixed(1)}</strong> · {p.rating_count} review(s)
            </p>
          )}
          <p className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-black" style={{ color: 'var(--shop-primary)' }}>{fmtMoney(unitPrice, shop.currency)}</span>
            {discount > 0 && <span className="text-lg text-slate-400 line-through">{fmtMoney(p.compare_at_price, shop.currency)}</span>}
            {discount > 0 && <Badge color="rose">Save {fmtMoney((p.compare_at_price || 0) - p.price, shop.currency)}</Badge>}
          </p>
          <p className={cn('mt-2 text-sm font-semibold', out ? 'text-rose-600' : stock <= p.low_stock_threshold ? 'text-amber-600' : 'text-emerald-600')}>
            {out ? 'Out of stock' : stock <= p.low_stock_threshold ? `Only ${stock} left — order soon` : 'In stock, ready to ship'}
          </p>
          {p.short_description && <p className="mt-4 leading-relaxed text-slate-600 dark:text-slate-300">{p.short_description}</p>}

          {(p.variants || []).length > 0 && (
            <div className="mt-6">
              <p className="label">Choose an option{variant ? `: ${variant.name}` : ''}</p>
              <div className="flex flex-wrap gap-2">
                {p.variants.map((v) => (
                  <button key={v.id} disabled={v.stock_quantity <= 0} onClick={() => setVariantId(v.id ?? null)}
                    className={cn('rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40',
                      variantId === v.id ? 'text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200')}
                    style={variantId === v.id ? { background: 'var(--shop-primary)', borderColor: 'var(--shop-primary)' } : undefined}>
                    {v.name}
                    {v.price_delta !== 0 && <span className="ml-1.5 font-semibold opacity-80">({v.price_delta > 0 ? '+' : ''}{fmtMoney(v.price_delta, shop.currency)})</span>}
                    {v.stock_quantity <= 0 && ' · Sold out'}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
              <button aria-label="Decrease quantity" className="p-3 px-3.5" onClick={() => setQty(Math.max(1, qty - 1))}><Minus className="h-4 w-4" /></button>
              <span className="min-w-8 text-center font-extrabold">{qty}</span>
              <button aria-label="Increase quantity" className="p-3 px-3.5" onClick={() => setQty(Math.min(stock || 1, qty + 1))}><Plus className="h-4 w-4" /></button>
            </div>
            <Button size="lg" className={cn('flex-1 sm:flex-none sm:px-10', primaryBtn)} style={primaryStyle} disabled={out} onClick={() => addToCart(false)}>
              <ShoppingCart className="h-5 w-5" /> {out ? 'Sold out' : 'Add to cart'}
            </Button>
            <Button size="lg" variant="outline" disabled={out} onClick={() => addToCart(true)}><Zap className="h-5 w-5 text-amber-500" /> Buy now</Button>
            <button aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
              onClick={() => { toggleWish(shop.slug, p.id); toast(wished ? 'Removed from wishlist' : 'Saved to wishlist', 'info'); }}
              className="rounded-full border border-slate-300 bg-white p-3.5 transition hover:scale-105 dark:border-slate-700 dark:bg-slate-900">
              <Heart className={cn('h-5 w-5', wished ? 'fill-rose-500 text-rose-500' : 'text-slate-500')} />
            </button>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {[
              { icon: <Truck className="h-5 w-5" />, title: 'Home delivery', text: shop.free_shipping_threshold ? `Free over ${fmtMoney(shop.free_shipping_threshold, shop.currency)}` : `From ${fmtMoney(shop.shipping_fee, shop.currency)}` },
              { icon: <ShieldCheck className="h-5 w-5" />, title: 'Secure checkout', text: 'COD, JazzCash, Easypaisa & card' },
              { icon: <ShoppingBag className="h-5 w-5" />, title: 'Easy tracking', text: 'Track with your order number' },
            ].map((b) => (
              <div key={b.title} className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <span style={{ color: 'var(--shop-primary)' }}>{b.icon}</span>
                <p className="mt-1.5 text-sm font-bold">{b.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{b.text}</p>
              </div>
            ))}
          </div>

          {(p.tags || []).length > 0 && (
            <div className="mt-6 flex flex-wrap gap-1.5">
              {p.tags.map((t) => <Badge key={t} color="slate">{t}</Badge>)}
            </div>
          )}
        </div>
      </div>

      {p.description && (
        <Card className="mt-12 p-6 sm:p-8">
          <h2 className="text-xl font-extrabold">Product details</h2>
          <p className="mt-3 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">{p.description}</p>
        </Card>
      )}

      {/* Reviews */}
      <div className="mt-12 grid items-start gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <h2 className="text-2xl font-extrabold">Customer reviews</h2>
          {reviews.isLoading ? <div className="mt-5"><SkeletonRows n={3} /></div>
            : (reviews.data || []).length === 0 ? (
              <Card className="mt-5"><EmptyState title="No reviews yet" message="Be the first to share your experience with this product." /></Card>
            ) : (
              <div className="mt-5 space-y-4">
                {(reviews.data || []).map((r) => (
                  <Card key={r.id} className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full font-bold text-white" style={primaryStyle}>{r.name.slice(0, 1).toUpperCase()}</span>
                      <div>
                        <p className="font-bold">{r.name}</p>
                        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><Stars value={r.rating} /> {fmtDate(r.created_at)}</p>
                      </div>
                    </div>
                    <p className="mt-3 leading-relaxed text-slate-700 dark:text-slate-200">{r.comment}</p>
                  </Card>
                ))}
              </div>
            )}
        </div>

        <Card className="p-6 lg:col-span-2">
          <h3 className="font-extrabold">Write a review</h3>
          <form onSubmit={(e) => { e.preventDefault(); submitReview.mutate(); }} className="mt-4 space-y-4">
            <div>
              <p className="label">Your rating</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setReviewForm({ ...reviewForm, rating: n })} className="transition hover:scale-110">
                    <Star className={cn('h-8 w-8', n <= reviewForm.rating ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200 dark:fill-slate-700 dark:text-slate-700')} />
                  </button>
                ))}
              </div>
            </div>
            <Field label="Your name *"><Input value={reviewForm.name} onChange={(e) => setReviewForm({ ...reviewForm, name: e.target.value })} required placeholder="Your name" /></Field>
            <Field label="Email (optional)"><Input type="email" value={reviewForm.email} onChange={(e) => setReviewForm({ ...reviewForm, email: e.target.value })} placeholder="you@example.com" /></Field>
            <Field label="Your review *"><Textarea rows={4} value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} required placeholder="How was the quality, delivery, value for money?" /></Field>
            <Button type="submit" className={cn('w-full', primaryBtn)} style={primaryStyle} loading={submitReview.isPending}>Submit review</Button>
          </form>
        </Card>
      </div>

      {(p.related || []).length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-extrabold">You may also like</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(p.related || []).slice(0, 4).map((r) => <ProductCard key={r.id} product={r} shop={shop} />)}
          </div>
        </section>
      )}
    </div>
  );
}

export function StoreSection({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-7xl animate-fadeUp px-4 py-8 sm:px-6">{children}</div>;
}
