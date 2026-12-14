import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BarChart3, Bot, Check, ChevronDown, CreditCard, Globe, Languages, LayoutDashboard,
  Menu, Moon, Package, Paintbrush, ShieldCheck, ShoppingBag, Sparkles, Store, Sun, TicketPercent,
  Truck, Wand2, X, Zap,
} from 'lucide-react';
import { useAuth } from '../store/auth';
import { useUi } from '../store/ui';
import { cn } from '../lib/utils';
import { Badge, Button, Logo } from '../components/ui';

const features = [
  { icon: <Sparkles className="h-6 w-6" />, title: 'AI Content Studio', text: 'Give a product name and a few features — get a polished title, description, bullet points, SEO meta and tags in seconds. English, Urdu or Roman Urdu.' },
  { icon: <Store className="h-6 w-6" />, title: 'Your own storefront', text: 'Every shop gets a themed public store with search, filters, wishlist, cart, checkout, coupons and order tracking — no coding needed.' },
  { icon: <Package className="h-6 w-6" />, title: 'Products & variants', text: 'Images, variants, SKUs, stock levels, categories, featured items and CSV import/export to manage your whole catalogue fast.' },
  { icon: <ShoppingBag className="h-6 w-6" />, title: 'Orders that flow', text: 'Track every order from pending to delivered, update payment status, add internal notes and keep customers informed.' },
  { icon: <BarChart3 className="h-6 w-6" />, title: 'Analytics & AI insights', text: 'Revenue charts, top products, category sales — plus an AI assistant that flags low stock, missing SEO and growth opportunities.' },
  { icon: <UsersIcon />, title: 'Team & roles', text: 'Invite managers and staff with the right level of access. Owners control everything; staff only handle orders.' },
  { icon: <TicketPercent className="h-6 w-6" />, title: 'Coupons & reviews', text: 'Run percent or fixed-amount promotions and moderate customer reviews to build trust and repeat sales.' },
  { icon: <Paintbrush className="h-6 w-6" />, title: 'Shop builder', text: 'Logo, banner, brand colours, announcement bar, shipping fees and policies — preview your store live as you edit.' },
  { icon: <ShieldCheck className="h-6 w-6" />, title: 'Safe by design', text: 'Each shop\'s data is strictly isolated. AI drafts always need your approval before anything is published.' },
];
function UsersIcon() { return <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5M16 5.2a3.5 3.5 0 0 1 0 5.9M17.8 15.3c2 .6 3.3 2.2 3.7 4.7" /></svg>; }

const steps = [
  { n: '1', title: 'Create your shop', text: 'Sign up, name your shop, pick a store URL and category. Your storefront is live instantly.' },
  { n: '2', title: 'Add products with AI', text: 'Type a few details and let the AI Content Studio write titles, descriptions and SEO for you — you approve every word.' },
  { n: '3', title: 'Share & sell', text: 'Send customers your store link. They browse, add to cart and check out with card, cash on delivery, JazzCash or Easypaisa.' },
  { n: '4', title: 'Grow with insights', text: 'Watch sales, stock and customer behaviour in your dashboard, and ask the AI assistant what to do next.' },
];

const plans = [
  { name: 'Free', price: 'Rs 0', period: 'forever', highlight: false, cta: 'Start free', features: ['1 shop', 'Up to 25 products', 'AI Content Studio (local engine)', 'Orders, customers & coupons', 'Public storefront with checkout', 'Basic analytics'] },
  { name: 'Pro', price: 'Rs 1,499', period: '/month', highlight: true, cta: 'Go Pro', features: ['3 shops', 'Unlimited products', 'Bulk AI generator', 'Advanced analytics & AI insights', 'Team members & roles', 'Custom colours & branding', 'Priority support'] },
  { name: 'Business', price: 'Rs 3,999', period: '/month', highlight: false, cta: 'Contact us', features: ['Unlimited shops', 'Everything in Pro', 'AI assistant with store data', 'CSV import/export at scale', 'Dedicated onboarding help', 'Early access to new features'] },
];

const faqs = [
  { q: 'What is SellGenius AI?', a: 'SellGenius AI is a multi-store e-commerce platform. You create a shop, add products (with AI help), and get a public storefront where customers can browse and order. A merchant dashboard handles products, inventory, orders, customers, coupons, reviews and analytics.' },
  { q: 'How does the AI Content Studio work?', a: 'You enter a product name, category, key features, materials, audience, language (English, Urdu or Roman Urdu) and tone. The studio drafts a title, short and full description, bullet points, SEO title/description and tags. Nothing is published automatically — you review, edit and explicitly apply the fields you like.' },
  { q: 'Can I run more than one shop?', a: 'Yes. One account can own several shops and switch between them from the dashboard. Each shop has its own products, orders, customers, theme and storefront URL, fully isolated from the others.' },
  { q: 'How do customers pay?', a: 'Checkout supports a sandbox card option for testing, cash on delivery, and manual JazzCash / Easypaisa instructions you configure in your shop settings. You confirm payment from the order page.' },
  { q: 'Do I need technical skills?', a: 'No. The shop builder, product forms and AI tools are designed for non-technical sellers. If you can fill a form, you can run a store.' },
  { q: 'Can my team help run the shop?', a: 'Yes. Invite team members by email as managers (full day-to-day control except team management) or staff (view data and update order status only).' },
];

export default function Landing() {
  const user = useAuth((s) => s.user);
  const { dark, toggleDark } = useUi();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const dashLink = user?.role === 'platform_admin' ? '/admin' : '/app';

  return (
    <div className="min-h-screen overflow-x-hidden bg-white dark:bg-slate-950">
      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/"><Logo /></Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
            <a href="#features" className="hover:text-brand-600">Features</a>
            <a href="#ai-studio" className="hover:text-brand-600">AI Studio</a>
            <a href="#how" className="hover:text-brand-600">How it works</a>
            <a href="#pricing" className="hover:text-brand-600">Pricing</a>
            <a href="#faq" className="hover:text-brand-600">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <button onClick={toggleDark} aria-label="Toggle dark mode" className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
              {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            {user ? (
              <Link to={dashLink}><Button size="sm"><LayoutDashboard className="h-4 w-4" /> Dashboard</Button></Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:block"><Button size="sm" variant="ghost">Log in</Button></Link>
                <Link to="/signup"><Button size="sm">Start selling <ArrowRight className="h-4 w-4" /></Button></Link>
              </>
            )}
            <button className="rounded-xl p-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu">
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="space-y-1 border-t border-slate-200 px-4 py-3 dark:border-slate-800 md:hidden" onClick={() => setMenuOpen(false)}>
            {[['#features', 'Features'], ['#ai-studio', 'AI Studio'], ['#how', 'How it works'], ['#pricing', 'Pricing'], ['#faq', 'FAQ']].map(([href, label]) => (
              <a key={href} href={href} className="block rounded-lg px-3 py-2 font-medium hover:bg-slate-100 dark:hover:bg-slate-800">{label}</a>
            ))}
            {!user && <Link to="/login" className="block rounded-lg px-3 py-2 font-medium hover:bg-slate-100 dark:hover:bg-slate-800">Log in</Link>}
          </nav>
        )}
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-brand-50 via-white to-white dark:from-brand-950/40 dark:via-slate-950 dark:to-slate-950" />
        <div className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-brand-400/20 blur-3xl" />
        <div className="pointer-events-none absolute left-0 top-40 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-2 lg:pt-20">
          <div className="animate-fadeUp">
            <Badge color="violet" className="px-3 py-1 text-[13px]"><Sparkles className="h-3.5 w-3.5" /> AI-powered e-commerce platform</Badge>
            <h1 className="mt-5 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Launch your online store. Let <span className="bg-gradient-to-r from-brand-600 to-indigo-600 bg-clip-text text-transparent">AI write</span> what sells.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600 dark:text-slate-300">
              SellGenius AI gives you a beautiful storefront, a complete merchant dashboard, and an AI Content Studio that turns a few product details into ready-to-publish titles, descriptions and SEO — in English, Urdu or Roman Urdu.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? dashLink : '/signup'}><Button size="lg">{user ? 'Open dashboard' : 'Create your shop free'} <ArrowRight className="h-5 w-5" /></Button></Link>
              <a href="#demo-stores"><Button size="lg" variant="outline"><Store className="h-5 w-5" /> See demo stores</Button></a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-500" /> No credit card to start</span>
              <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-500" /> Multiple shops, one account</span>
              <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-500" /> COD, JazzCash &amp; Easypaisa</span>
            </div>
          </div>
          <div className="relative animate-fadeUp">
            <div className="overflow-hidden rounded-3xl border border-slate-200 shadow-2xl dark:border-slate-800">
              <img src="/demo/hero-fashion.svg" alt="Demo fashion storefront hero" className="w-full" />
            </div>
            <div className="absolute -bottom-6 -left-3 w-64 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:-left-8">
              <p className="flex items-center gap-2 text-sm font-bold"><Wand2 className="h-4 w-4 text-brand-600" /> AI draft ready</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                “Premium Cotton Tee — breathable comfort for everyday wear…” Title, bullets &amp; SEO generated. Review &amp; apply.
              </p>
              <div className="mt-3 flex gap-2">
                <span className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white">Apply</span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">Edit first</span>
              </div>
            </div>
            <div className="absolute -right-2 -top-5 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:-right-4">
              <p className="flex items-center gap-2 text-sm font-bold"><Zap className="h-4 w-4 text-amber-500" /> Bulk AI</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Rewrite a whole catalogue at once</p>
            </div>
          </div>
        </div>
      </section>

      {/* Demo stores */}
      <section id="demo-stores" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight">Explore live demo stores</h2>
          <p className="mx-auto mt-2 max-w-2xl text-slate-600 dark:text-slate-300">Two fully working sample shops built on SellGenius AI. Browse, add to cart and try checkout — no account needed.</p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {[
            { slug: 'urbankart', name: 'UrbanKart Fashion', img: '/demo/hero-fashion.svg', text: 'Fashion storefront with categories, variants, wishlist, coupons and reviews.' },
            { slug: 'technova', name: 'TechNova Gadgets', img: '/demo/hero-tech.svg', text: 'Electronics store with smart filtering, product galleries and order tracking.' },
          ].map((s) => (
            <Link key={s.slug} to={`/store/${s.slug}`} className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-soft transition hover:-translate-y-1 hover:shadow-2xl dark:border-slate-800 dark:bg-slate-900">
              <img src={s.img} alt={s.name} className="w-full transition duration-500 group-hover:scale-[1.02]" />
              <div className="flex items-center justify-between gap-4 p-6">
                <div>
                  <h3 className="text-lg font-extrabold">{s.name}</h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{s.text}</p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-glow transition group-hover:translate-x-1"><ArrowRight className="h-5 w-5" /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-slate-50 py-20 dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <Badge color="violet">Everything included</Badge>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">One platform, your whole business</h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600 dark:text-slate-300">Storefront, dashboard, AI writing, inventory, orders and analytics — designed to work together from day one.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900">
                <div className="inline-flex rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-600 p-3 text-white shadow-glow">{f.icon}</div>
                <h3 className="mt-4 font-extrabold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Studio showcase */}
      <section id="ai-studio" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <Badge color="violet"><Bot className="h-3.5 w-3.5" /> AI Content Studio</Badge>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">From rough notes to ready-to-sell listings</h2>
            <p className="mt-4 text-slate-600 dark:text-slate-300">
              Writing product pages is the slowest part of selling online. Describe your product in a few words, choose a tone and language, and SellGenius AI drafts the complete listing. You stay in control — review every field and apply only what you approve.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                ['English, Urdu & Roman Urdu', 'Reach customers in the language they actually read.'],
                ['Four brand tones', 'Professional, playful, luxe or friendly — matched to your shop\'s voice.'],
                ['Bulk generation', 'Refresh dozens of listings in one run, then approve them one by one or all at once.'],
                ['SEO built in', 'Search titles, meta descriptions and tags generated alongside the copy.'],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40"><Check className="h-4 w-4" /></span>
                  <span><strong>{t}.</strong> <span className="text-slate-600 dark:text-slate-300">{d}</span></span>
                </li>
              ))}
            </ul>
            <Link to={user ? '/app/ai-studio' : '/signup'} className="mt-8 inline-block"><Button size="lg"><Sparkles className="h-5 w-5" /> Try the AI Studio</Button></Link>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">You type</p>
            <div className="mt-2 rounded-2xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
              <p><strong>Product:</strong> Cotton kurta</p>
              <p className="mt-1"><strong>Features:</strong> breathable, hand-embroidered neckline, summer wear</p>
              <p className="mt-1 flex items-center gap-1.5"><Languages className="h-4 w-4 text-brand-600" /> Roman Urdu · Friendly tone</p>
            </div>
            <div className="my-4 flex items-center gap-3 text-brand-600">
              <span className="h-px flex-1 bg-brand-200 dark:bg-brand-900" />
              <Wand2 className="h-5 w-5" />
              <span className="text-sm font-bold">AI generates</span>
              <span className="h-px flex-1 bg-brand-200 dark:bg-brand-900" />
            </div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Example output</p>
            <div className="mt-2 space-y-3 rounded-2xl border border-brand-100 bg-brand-50/60 p-4 text-sm dark:border-brand-900/50 dark:bg-brand-950/30">
              <p className="font-extrabold">Garmiyon Ke Liye Premium Cotton Kurta — Hand-Embroidered Neckline</p>
              <p className="text-slate-600 dark:text-slate-300">Halka, hawa-daar aur rozana pehnne ke liye perfect. Soft cotton fabric jo poora din comfortable rakhe…</p>
              <ul className="list-inside list-disc space-y-1 text-slate-600 dark:text-slate-300">
                <li>Breathable premium cotton</li>
                <li>Hand-embroidered neckline detailing</li>
                <li>Ideal for summer days &amp; casual outings</li>
              </ul>
              <div className="flex flex-wrap gap-1.5">
                {['cotton kurta', 'summer wear', 'embroidered', 'men fashion'].map((t) => <Badge key={t} color="violet">{t}</Badge>)}
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Illustrative example. Your drafts are generated from your own product details and never published without your approval.</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-700 py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Selling online, in four steps</h2>
            <p className="mx-auto mt-3 max-w-2xl text-white/85">No developers, no plugins, no spreadsheets. Just your products and a link to share.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <div key={s.n} className="rounded-3xl bg-white/10 p-6 backdrop-blur transition hover:bg-white/15">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-lg font-black text-brand-700">{s.n}</span>
                <h3 className="mt-4 font-extrabold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/85">{s.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm font-medium text-white/90">
            <span className="flex items-center gap-2"><Truck className="h-5 w-5" /> Standard &amp; express shipping</span>
            <span className="flex items-center gap-2"><CreditCard className="h-5 w-5" /> Card, COD, JazzCash, Easypaisa</span>
            <span className="flex items-center gap-2"><Globe className="h-5 w-5" /> Your own store URL</span>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="text-center">
          <Badge color="violet">Pricing</Badge>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Start free, upgrade when you grow</h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600 dark:text-slate-300">Simple plans for solo sellers and growing teams. Prices shown for illustration — every feature below is available in the demo.</p>
        </div>
        <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-3">
          {plans.map((p) => (
            <div key={p.name} className={cn(
              'relative flex flex-col rounded-3xl border p-7',
              p.highlight
                ? 'border-brand-600 bg-gradient-to-b from-brand-600 to-indigo-700 text-white shadow-glow lg:-my-3 lg:py-10'
                : 'border-slate-200 bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900',
            )}>
              {p.highlight && <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-amber-950">MOST POPULAR</span>}
              <h3 className="font-extrabold">{p.name}</h3>
              <p className="mt-3"><span className="text-4xl font-black tracking-tight">{p.price}</span> <span className={p.highlight ? 'text-white/80' : 'text-slate-500'}>{p.period}</span></p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className={cn('mt-0.5 h-4 w-4 shrink-0', p.highlight ? 'text-amber-300' : 'text-emerald-500')} />
                    <span className={p.highlight ? 'text-white/95' : 'text-slate-600 dark:text-slate-300'}>{f}</span>
                  </li>
                ))}
              </ul>
              <Link to="/signup" className="mt-8">
                <Button className={cn('w-full', p.highlight && 'bg-white text-brand-700 shadow-none hover:bg-brand-50')} variant={p.highlight ? 'secondary' : 'primary'} size="lg">{p.cta}</Button>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-slate-50 py-20 dark:bg-slate-900/50">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-3xl font-extrabold tracking-tight">Frequently asked questions</h2>
          </div>
          <div className="mt-10 space-y-3">
            {faqs.map((f, i) => (
              <div key={f.q} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <button className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-bold" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  {f.q}
                  <ChevronDown className={cn('h-5 w-5 shrink-0 text-brand-600 transition', openFaq === i && 'rotate-180')} />
                </button>
                {openFaq === i && <p className="px-5 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-700 px-6 py-14 text-center text-white shadow-glow sm:px-12">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <h2 className="relative text-3xl font-black tracking-tight sm:text-4xl">Your store could be live today</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-white/90">Create a free account, add your first product with AI help, and share your store link with customers.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link to={user ? dashLink : '/signup'}><Button size="lg" className="bg-white text-brand-700 shadow-none hover:bg-brand-50">{user ? 'Open your dashboard' : 'Create free account'} <ArrowRight className="h-5 w-5" /></Button></Link>
            <Link to="/store/urbankart"><Button size="lg" variant="outline" className="border-white/50 bg-transparent text-white hover:bg-white/10">Visit a demo store</Button></Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-slate-600 dark:text-slate-300">The AI-powered multi-store e-commerce platform for modern sellers.</p>
          </div>
          <div>
            <h4 className="font-extrabold">Product</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <li><a href="#features" className="hover:text-brand-600">Features</a></li>
              <li><a href="#ai-studio" className="hover:text-brand-600">AI Content Studio</a></li>
              <li><a href="#pricing" className="hover:text-brand-600">Pricing</a></li>
              <li><a href="#faq" className="hover:text-brand-600">FAQ</a></li>
            </ul>
          </div>
          <div>
            <h4 className="font-extrabold">Demo stores</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <li><Link to="/store/urbankart" className="hover:text-brand-600">UrbanKart Fashion</Link></li>
              <li><Link to="/store/technova" className="hover:text-brand-600">TechNova Gadgets</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-extrabold">Account</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <li><Link to="/login" className="hover:text-brand-600">Log in</Link></li>
              <li><Link to="/signup" className="hover:text-brand-600">Create account</Link></li>
              <li><Link to="/forgot-password" className="hover:text-brand-600">Forgot password</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-200 py-5 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          © {new Date().getFullYear()} SellGenius AI. Sell smarter, with AI.
        </div>
      </footer>
    </div>
  );
}
