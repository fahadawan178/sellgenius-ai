import { forwardRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, ShoppingBag, Sparkles, Store } from 'lucide-react';
import { AuthApi, ShopApi } from '../api/client';
import { useAuth, useShopStore } from '../store/auth';
import { toast } from '../store/ui';
import { errMsg, slugify } from '../lib/utils';
import { Button, Field, Input, Logo, Select } from '../components/ui';
import { useQueryClient } from '@tanstack/react-query';

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-800 p-12 text-white lg:flex lg:flex-col">
        <Link to="/"><Logo light /></Link>
        <div className="my-auto max-w-md">
          <h2 className="text-4xl font-black leading-tight">Sell smarter,<br />with AI on your team.</h2>
          <ul className="mt-8 space-y-4 text-white/90">
            {[
              ['AI Content Studio', 'Product titles, descriptions & SEO in seconds'],
              ['Your own storefront', 'Themed shop with cart, checkout & order tracking'],
              ['Full merchant dashboard', 'Products, inventory, orders, analytics & team roles'],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                <span><strong className="text-white">{t}.</strong> {d}</span>
              </li>
            ))}
          </ul>
        </div>
        <img src="/demo/tech-1.svg" alt="" className="pointer-events-none absolute -bottom-16 -right-16 w-96 rotate-[-6deg] rounded-3xl opacity-30" />
        <p className="relative text-sm text-white/70">Demo stores: <Link to="/store/urbankart" className="font-semibold text-white underline">UrbanKart</Link> · <Link to="/store/technova" className="font-semibold text-white underline">TechNova</Link></p>
      </div>
      <div className="flex items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
        <div className="w-full max-w-md animate-fadeUp">
          <div className="mb-8 lg:hidden"><Link to="/"><Logo /></Link></div>
          <h1 className="text-3xl font-black tracking-tight">{title}</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{subtitle}</p>
          <div className="card mt-7 p-6 sm:p-7">{children}</div>
          <div className="mt-5 text-center text-sm text-slate-600 dark:text-slate-300">{footer}</div>
        </div>
      </div>
    </div>
  );
}

const PasswordInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function PasswordInput(props, ref) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} ref={ref} type={show ? 'text' : 'password'} className="pr-11" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
        {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
});

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
type LoginForm = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: 'Platform Admin', email: 'admin@sellgenius.ai', password: 'Admin@123', icon: <ShieldCheck className="h-4 w-4" /> },
  { label: 'Merchant — UrbanKart', email: 'merchant@sellgenius.ai', password: 'Merchant@123', icon: <Store className="h-4 w-4" /> },
  { label: 'Merchant — TechNova', email: 'merchant2@sellgenius.ai', password: 'Merchant@123', icon: <Sparkles className="h-4 w-4" /> },
  { label: 'Customer', email: 'customer@sellgenius.ai', password: 'Customer@123', icon: <ShoppingBag className="h-4 w-4" /> },
];

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuth((s) => s.setAuth);
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    setSubmitting(true);
    try {
      const res = await AuthApi.login(values.email.trim(), values.password);
      setAuth(res.user, res.access_token, res.refresh_token);
      toast(`Welcome back, ${res.user.name}!`);
      const from = (location.state as { from?: string } | null)?.from;
      if (res.user.role === 'platform_admin') navigate('/admin');
      else if (res.user.role === 'customer') navigate(from && from.startsWith('/store') ? from : '/');
      else navigate(from && from.startsWith('/app') ? from : '/app');
    } catch (e) {
      toast(errMsg(e, 'Login failed. Check your email and password.'), 'error');
    } finally { setSubmitting(false); }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to your SellGenius AI dashboard."
      footer={<>New to SellGenius AI? <Link to="/signup" className="font-bold text-brand-600 hover:underline">Create an account</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" placeholder="you@example.com" autoComplete="email" {...register('email')} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput placeholder="Your password" autoComplete="current-password" {...register('password')} />
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-semibold text-brand-600 hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={submitting}>Log in <ArrowRight className="h-5 w-5" /></Button>
      </form>
      <div className="mt-6 border-t border-dashed border-slate-300 pt-5 dark:border-slate-700">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Demo accounts — tap to fill</p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((d) => (
            <button key={d.email} type="button"
              onClick={() => { setValue('email', d.email, { shouldValidate: true }); setValue('password', d.password, { shouldValidate: true }); toast(`Filled demo login: ${d.label}`, 'info'); }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-sm font-semibold transition hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-brand-950/40">
              <span className="text-brand-600">{d.icon}</span>{d.label}
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">Demo credentials are seeded for evaluation. Change passwords before real use.</p>
      </div>
    </AuthShell>
  );
}

const signupSchema = z.object({
  name: z.string().min(2, 'Enter your name'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
type SignupForm = z.infer<typeof signupSchema>;

export function SignupPage() {
  const navigate = useNavigate();
  const setAuth = useAuth((s) => s.setAuth);
  const setSelectedShopId = useShopStore((s) => s.setSelectedShopId);
  const qc = useQueryClient();
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [shopName, setShopName] = useState('');
  const [shopSlug, setShopSlug] = useState('');
  const [category, setCategory] = useState('Fashion');
  const { register, handleSubmit, formState: { errors } } = useForm<SignupForm>({ resolver: zodResolver(signupSchema) });

  const onRegister = async (values: SignupForm) => {
    setSubmitting(true);
    try {
      const res = await AuthApi.register(values.name.trim(), values.email.trim(), values.password);
      setAuth(res.user, res.access_token, res.refresh_token);
      toast('Account created! Now let\'s set up your first shop.');
      setStep(2);
    } catch (e) {
      toast(errMsg(e, 'Could not create your account.'), 'error');
    } finally { setSubmitting(false); }
  };

  const onCreateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const shop = await ShopApi.create({ name: shopName.trim(), slug: shopSlug.trim() || slugify(shopName), category });
      setSelectedShopId(shop.id);
      qc.invalidateQueries({ queryKey: ['shops', 'mine'] });
      toast(`Your shop "${shop.name}" is live at /store/${shop.slug}`);
      navigate('/app');
    } catch (err) {
      toast(errMsg(err, 'Could not create the shop. Try a different slug.'), 'error');
    } finally { setSubmitting(false); }
  };

  return (
    <AuthShell
      title={step === 1 ? 'Create your account' : 'Set up your first shop'}
      subtitle={step === 1 ? 'Start selling online in minutes — free.' : 'Name your shop and choose its store URL. You can change everything later.'}
      footer={<>Already have an account? <Link to="/login" className="font-bold text-brand-600 hover:underline">Log in</Link></>}>
      <div className="mb-6 flex items-center gap-2">
        {[1, 2].map((n) => (
          <div key={n} className="flex flex-1 items-center gap-2">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black ${step >= n ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-500 dark:bg-slate-700'}`}>{n}</span>
            <span className="text-sm font-semibold">{n === 1 ? 'Account' : 'Your shop'}</span>
            {n === 1 && <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />}
          </div>
        ))}
      </div>
      {step === 1 ? (
        <form onSubmit={handleSubmit(onRegister)} className="space-y-4">
          <Field label="Your name" error={errors.name?.message}>
            <Input placeholder="e.g. Ahmed Khan" autoComplete="name" {...register('name')} />
          </Field>
          <Field label="Email" error={errors.email?.message}>
            <Input type="email" placeholder="you@example.com" autoComplete="email" {...register('email')} />
          </Field>
          <Field label="Password" error={errors.password?.message} hint="At least 6 characters.">
            <PasswordInput placeholder="Create a password" autoComplete="new-password" {...register('password')} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={submitting}>Create account <ArrowRight className="h-5 w-5" /></Button>
        </form>
      ) : (
        <form onSubmit={onCreateShop} className="space-y-4">
          <Field label="Shop name">
            <Input value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="e.g. Ahmed Fashion Store" required />
          </Field>
          <Field label="Store URL slug" hint={`Customers will visit /store/${shopSlug.trim() || slugify(shopName) || 'your-shop'}`}>
            <Input value={shopSlug} onChange={(e) => setShopSlug(slugify(e.target.value))} placeholder={slugify(shopName) || 'your-shop'} />
          </Field>
          <Field label="Shop category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {['Fashion', 'Electronics', 'Beauty', 'Home & Living', 'Food & Grocery', 'Sports', 'Books', 'Other'].map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={submitting}><Store className="h-5 w-5" /> Create shop &amp; open dashboard</Button>
          <button type="button" onClick={() => navigate('/app')} className="w-full text-center text-sm font-semibold text-slate-500 hover:text-brand-600">
            Skip for now — I&apos;ll create a shop later
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message: string; dev_reset_token?: string } | null>(null);

  return (
    <AuthShell title="Forgot password?" subtitle="Enter your account email and we'll send reset instructions."
      footer={<>Remembered it? <Link to="/login" className="font-bold text-brand-600 hover:underline">Back to login</Link></>}>
      {result ? (
        <div className="space-y-4">
          <div className="flex gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200">
            <CheckCircle2 className="h-5 w-5 shrink-0" /><p>{result.message}</p>
          </div>
          {result.dev_reset_token && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-800 dark:bg-amber-900/20">
              <p className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-200"><KeyRound className="h-4 w-4" /> Development mode</p>
              <p className="mt-1 text-amber-700 dark:text-amber-300">Email isn&apos;t configured on this server, so here is your reset token:</p>
              <code className="mt-2 block break-all rounded-lg bg-white px-3 py-2 font-mono text-xs dark:bg-slate-900">{result.dev_reset_token}</code>
              <Link to={`/reset-password?token=${encodeURIComponent(result.dev_reset_token)}`} className="mt-3 inline-block">
                <Button size="sm">Reset password now <ArrowRight className="h-4 w-4" /></Button>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setLoading(true);
            try { setResult(await AuthApi.forgot(email.trim())); }
            catch (err) { toast(errMsg(err), 'error'); }
            finally { setLoading(false); }
          }}
          className="space-y-4"
        >
          <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></Field>
          <Button type="submit" className="w-full" size="lg" loading={loading}>Send reset instructions</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  return (
    <AuthShell title="Reset password" subtitle="Paste your reset token and choose a new password."
      footer={<>Back to <Link to="/login" className="font-bold text-brand-600 hover:underline">login</Link></>}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (password !== confirm) { toast('Passwords do not match', 'error'); return; }
          setLoading(true);
          try {
            await AuthApi.reset(token.trim(), password);
            toast('Password reset successful. Please log in.');
            navigate('/login');
          } catch (err) { toast(errMsg(err, 'Reset failed. The token may have expired.'), 'error'); }
          finally { setLoading(false); }
        }}
        className="space-y-4"
      >
        <Field label="Reset token"><Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Token from your email" required /></Field>
        <Field label="New password"><PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" required minLength={6} /></Field>
        <Field label="Confirm new password"><PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat the new password" required /></Field>
        <Button type="submit" className="w-full" size="lg" loading={loading}>Set new password</Button>
      </form>
    </AuthShell>
  );
}
