import { useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3, Bell, Boxes, ChevronDown, ClipboardList, ExternalLink, FolderTree, LayoutDashboard,
  LogOut, Menu, Moon, Package, Paintbrush, Plus, ShieldCheck, ShoppingBag, Sparkles, Sun,
  TicketPercent, Users, UsersRound, Wand2, X, Bot, Star, Store, Layers,
} from 'lucide-react';
import { AuthApi, NotificationApi, ShopApi } from '../api/client';
import { useAuth } from '../store/auth';
import { useUi, toast } from '../store/ui';
import { useCurrentShop } from '../lib/hooks';
import { cn, errMsg, slugify } from '../lib/utils';
import { Badge, Button, Field, Input, Logo, Modal, Select } from './ui';

export function RequireAuth({ children, adminOnly }: { children?: ReactNode; adminOnly?: boolean }) {
  const user = useAuth((s) => s.user);
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (adminOnly && user.role !== 'platform_admin') return <Navigate to="/app" replace />;
  if (!adminOnly && user.role === 'platform_admin') return <Navigate to="/admin" replace />;
  if (!adminOnly && user.role === 'customer') return <Navigate to="/" replace />;
  return <>{children ?? <Outlet />}</>;
}

function DarkToggle() {
  const { dark, toggleDark } = useUi();
  return (
    <button onClick={toggleDark} aria-label="Toggle dark mode" className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white">
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

function ProfileMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const qc = useQueryClient();

  const doLogout = async () => {
    try { await AuthApi.logout(); } catch { /* token may already be invalid */ }
    logout();
    qc.clear();
    navigate('/');
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl p-1.5 pr-2 transition hover:bg-slate-100 dark:hover:bg-slate-800">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-sm font-bold text-white">
          {(user?.name || '?').slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block max-w-[130px] truncate text-sm font-semibold leading-tight">{user?.name}</span>
          <span className="block text-xs capitalize text-slate-500 dark:text-slate-400">{user?.role.replace('_', ' ')}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl animate-fadeUp dark:border-slate-700 dark:bg-slate-900">
            <div className="px-3 py-2">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-xs text-slate-500">{user?.email}</p>
            </div>
            <button className="nav-link w-full" onClick={() => { setOpen(false); setName(user?.name || ''); setShowSettings(true); }}>
              <UsersRound className="h-4 w-4" /> Profile &amp; password
            </button>
            <Link to="/" className="nav-link" onClick={() => setOpen(false)}><Store className="h-4 w-4" /> SellGenius home</Link>
            <button className="nav-link w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-900/20" onClick={doLogout}>
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        </>
      )}
      <Modal open={showSettings} onClose={() => setShowSettings(false)} title="Profile & password">
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const u = await AuthApi.updateMe(name.trim());
                useAuth.getState().setUser(u);
                toast('Profile updated');
              } catch (err) { toast(errMsg(err), 'error'); }
            }}
            className="space-y-3"
          >
            <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
            <Button type="submit" size="sm">Save name</Button>
          </form>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await AuthApi.changePassword(curPw, newPw);
                setCurPw(''); setNewPw('');
                toast('Password changed');
              } catch (err) { toast(errMsg(err), 'error'); }
            }}
            className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800"
          >
            <Field label="Current password"><Input type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} required /></Field>
            <Field label="New password"><Input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} required minLength={6} /></Field>
            <Button type="submit" size="sm" variant="outline">Change password</Button>
          </form>
        </div>
      </Modal>
    </div>
  );
}

function NotificationsBell() {
  const navigate = useNavigate();
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: NotificationApi.list, refetchInterval: 60000 });
  const unread = data?.unread ?? 0;
  return (
    <button onClick={() => navigate('/app/notifications')} aria-label="Notifications" className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white">
      <Bell className="h-5 w-5" />
      {unread > 0 && (
        <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>
      )}
    </button>
  );
}

export function CreateShopDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (slug: string) => void }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('Fashion');
  const qc = useQueryClient();
  const { setSelectedShopId } = useCurrentShop();
  const mutation = useMutation({
    mutationFn: () => ShopApi.create({ name: name.trim(), slug: slug.trim() || slugify(name), category }),
    onSuccess: (shop) => {
      qc.invalidateQueries({ queryKey: ['shops', 'mine'] });
      setSelectedShopId(shop.id);
      toast(`Shop "${shop.name}" created`);
      setName(''); setSlug('');
      onClose();
      onCreated?.(shop.slug);
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  return (
    <Modal open={open} onClose={onClose} title="Create a new shop">
      <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="space-y-4">
        <Field label="Shop name">
          <Input value={name} onChange={(e) => { setName(e.target.value); if (!slug) setSlug(''); }} placeholder="e.g. My Fashion Store" required />
        </Field>
        <Field label="Store URL slug" hint={`Your storefront will be at /store/${slug.trim() || slugify(name) || 'your-shop'}`}>
          <Input value={slug} onChange={(e) => setSlug(slugify(e.target.value))} placeholder={slugify(name) || 'your-shop'} />
        </Field>
        <Field label="Category">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {['Fashion', 'Electronics', 'Beauty', 'Home & Living', 'Food & Grocery', 'Sports', 'Books', 'Other'].map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={mutation.isPending}><Plus className="h-4 w-4" /> Create shop</Button>
        </div>
      </form>
    </Modal>
  );
}

interface NavItem { to: string; label: string; icon: ReactNode; roles: string[]; end?: boolean }
const merchantNav: NavItem[] = [
  { to: '/app', label: 'Overview', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['owner', 'manager', 'staff'], end: true },
  { to: '/app/products', label: 'Products', icon: <Package className="h-5 w-5" />, roles: ['owner', 'manager', 'staff'] },
  { to: '/app/categories', label: 'Categories', icon: <FolderTree className="h-5 w-5" />, roles: ['owner', 'manager'] },
  { to: '/app/ai-studio', label: 'AI Content Studio', icon: <Sparkles className="h-5 w-5" />, roles: ['owner', 'manager'] },
  { to: '/app/bulk-ai', label: 'Bulk AI Generator', icon: <Layers className="h-5 w-5" />, roles: ['owner', 'manager'] },
  { to: '/app/inventory', label: 'Inventory', icon: <Boxes className="h-5 w-5" />, roles: ['owner', 'manager', 'staff'] },
  { to: '/app/orders', label: 'Orders', icon: <ShoppingBag className="h-5 w-5" />, roles: ['owner', 'manager', 'staff'] },
  { to: '/app/customers', label: 'Customers', icon: <Users className="h-5 w-5" />, roles: ['owner', 'manager', 'staff'] },
  { to: '/app/coupons', label: 'Coupons', icon: <TicketPercent className="h-5 w-5" />, roles: ['owner', 'manager'] },
  { to: '/app/reviews', label: 'Reviews', icon: <Star className="h-5 w-5" />, roles: ['owner', 'manager'] },
  { to: '/app/analytics', label: 'Analytics', icon: <BarChart3 className="h-5 w-5" />, roles: ['owner', 'manager'] },
  { to: '/app/ai-assistant', label: 'AI Assistant', icon: <Bot className="h-5 w-5" />, roles: ['owner', 'manager'] },
  { to: '/app/notifications', label: 'Notifications', icon: <Bell className="h-5 w-5" />, roles: ['owner', 'manager', 'staff'] },
  { to: '/app/shop-builder', label: 'Shop Builder', icon: <Paintbrush className="h-5 w-5" />, roles: ['owner', 'manager'] },
  { to: '/app/team', label: 'Team & Roles', icon: <ShieldCheck className="h-5 w-5" />, roles: ['owner'] },
];

function SidebarShell({ nav, header, footer, children }: { nav: ReactNode; header: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="px-5 py-5"><Link to="/"><Logo /></Link></div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">{nav}</div>
        {footer}
      </aside>
      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-2xl animate-fadeUp dark:bg-slate-900">
            <div className="flex items-center justify-between px-5 py-4">
              <Logo />
              <button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="rounded-full p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-4" onClick={() => setMobileOpen(false)}>{nav}</div>
            {footer}
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-200 bg-white/85 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85 sm:px-6">
          <button className="rounded-xl p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">{header}</div>
          {children}
        </header>
      </div>
    </div>
  );
}

export function MerchantLayout() {
  const { shops, shop, role, setSelectedShopId } = useCurrentShop();
  const [createOpen, setCreateOpen] = useState(false);
  const navigate = useNavigate();

  const nav = (
    <nav className="space-y-1">
      {merchantNav.filter((i) => !role || i.roles.includes(role)).map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cn('nav-link', isActive && 'nav-link-active')}>
          {item.icon}<span className="flex-1">{item.label}</span>
          {(item.label.includes('AI')) && <Wand2 className="h-3.5 w-3.5 opacity-70" />}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <>
      <SidebarShell
        nav={nav}
        header={
          <div className="flex items-center gap-2">
            <Select
              aria-label="Switch shop"
              className="w-auto max-w-[220px] font-semibold"
              value={shop?.id ?? ''}
              onChange={(e) => { setSelectedShopId(Number(e.target.value)); navigate('/app'); }}
            >
              {shops.length === 0 && <option value="">No shop yet</option>}
              {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            {role && <Badge color="violet" className="hidden sm:inline-flex">{role}</Badge>}
            {shop && !shop.is_active && <Badge color="rose">Suspended</Badge>}
            <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)} className="hidden sm:inline-flex">
              <Plus className="h-4 w-4" /> New shop
            </Button>
            {shop && (
              <a href={`/store/${shop.slug}`} target="_blank" rel="noreferrer" className="hidden items-center gap-1 text-sm font-semibold text-brand-600 hover:underline md:inline-flex">
                View store <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        }
        footer={
          <div className="border-t border-slate-200 p-4 dark:border-slate-800">
            <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-600 p-4 text-white">
              <p className="flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4" /> AI Content Studio</p>
              <p className="mt-1 text-xs text-white/85">Turn a few product details into ready-to-publish titles, descriptions and SEO.</p>
              <Link to="/app/ai-studio" className="mt-3 inline-block rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-brand-700">Try it now</Link>
            </div>
          </div>
        }
      >
        <button className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 sm:hidden" onClick={() => setCreateOpen(true)} aria-label="Create shop">
          <Plus className="h-5 w-5" />
        </button>
        <NotificationsBell />
        <DarkToggle />
        <ProfileMenu />
      </SidebarShell>
      <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:pl-[calc(16rem+1.5rem)]">
        <Outlet />
      </main>
      <CreateShopDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  );
}

export function AdminLayout() {
  const navItems: NavItem[] = [
    { to: '/admin', label: 'Platform Overview', icon: <LayoutDashboard className="h-5 w-5" />, roles: [], end: true },
    { to: '/admin/users', label: 'Users', icon: <Users className="h-5 w-5" />, roles: [] },
    { to: '/admin/shops', label: 'Shops', icon: <Store className="h-5 w-5" />, roles: [] },
    { to: '/admin/activity', label: 'Activity Log', icon: <ClipboardList className="h-5 w-5" />, roles: [] },
  ];
  const nav = (
    <nav className="space-y-1">
      <p className="px-3 pb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Platform Admin</p>
      {navItems.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cn('nav-link', isActive && 'nav-link-active')}>
          {item.icon}{item.label}
        </NavLink>
      ))}
    </nav>
  );
  return (
    <>
      <SidebarShell
        nav={nav}
        header={<p className="font-bold">Platform administration</p>}
        footer={<div className="border-t border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">SellGenius AI platform console. Changes here affect all merchants.</div>}
      >
        <DarkToggle />
        <ProfileMenu />
      </SidebarShell>
      <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:pl-[calc(16rem+1.5rem)]">
        <Outlet />
      </main>
    </>
  );
}
