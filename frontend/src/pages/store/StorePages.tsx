import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight, Banknote, CheckCircle2, CreditCard, Heart, Mail, MapPin, Minus, PackageSearch,
  Phone, Plus, ShieldCheck, ShoppingCart, Smartphone, TicketPercent, Trash2, Truck,
} from 'lucide-react';
import { StoreApi } from '../../api/client';
import type { Order } from '../../api/types';
import { useAuth } from '../../store/auth';
import { cartCount, cartSubtotal, EMPTY_CART, EMPTY_WISH, useCart } from '../../store/cart';
import { toast } from '../../store/ui';
import { cn, errMsg, fmtDate, fmtDateTime, fmtMoney, resolveUrl, titleCase, uid } from '../../lib/utils';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, SkeletonRows, Textarea, statusColor } from '../../components/ui';
import { ProductCard, StoreSection, useStore } from './Storefront';

const primaryStyle = { background: 'var(--shop-primary)' } as CSSProperties;
const primaryBtn = 'text-white shadow-lg transition hover:opacity-90';

function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const { shop } = useStore();
  const threshold = shop.free_shipping_threshold;
  if (!threshold) return null;
  const pct = Math.min(100, (subtotal / threshold) * 100);
  return (
    <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
      <p className="text-sm font-semibold">
        {subtotal >= threshold
          ? 'You unlocked FREE standard delivery!'
          : <>Add <strong>{fmtMoney(threshold - subtotal, shop.currency)}</strong> more for free standard delivery</>}
      </p>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, var(--shop-primary), var(--shop-accent))' }} />
      </div>
    </div>
  );
}

/* ---------------- Cart page ---------------- */

export function StoreCartPage() {
  const { shop } = useStore();
  const items = useCart((s) => s.carts[shop.slug] || EMPTY_CART);
  const { setQty, remove, clear } = useCart();
  const subtotal = cartSubtotal(items);

  return (
    <StoreSection>
      <h1 className="text-3xl font-black tracking-tight">Your cart</h1>
      <p className="mt-1 text-slate-500 dark:text-slate-400">{cartCount(items)} item(s) from {shop.name}</p>
      {items.length === 0 ? (
        <Card className="mt-8">
          <EmptyState title="Your cart is empty" message="Add some products and they'll show up here."
            action={<Link to={`/store/${shop.slug}`}><Button style={primaryStyle} className={primaryBtn}>Browse products</Button></Link>} />
        </Card>
      ) : (
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {items.map((item) => (
              <Card key={`${item.product_id}:${item.variant_id ?? ''}`} className="flex gap-4 p-4">
                {item.image_url
                  ? <img src={resolveUrl(item.image_url)} alt="" className="h-24 w-24 shrink-0 rounded-2xl object-cover" />
                  : <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-2xl font-black dark:bg-slate-800">{item.title.slice(0, 1)}</div>}
                <div className="min-w-0 flex-1">
                  <Link to={`/store/${shop.slug}/product/${item.slug}`} className="font-bold hover:underline">{item.title}</Link>
                  {item.variant_name && <p className="text-sm text-slate-500 dark:text-slate-400">{item.variant_name}</p>}
                  <p className="mt-1 font-extrabold" style={{ color: 'var(--shop-primary)' }}>{fmtMoney(item.price, shop.currency)}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="flex items-center rounded-full border border-slate-300 dark:border-slate-700">
                      <button aria-label="Decrease quantity" className="p-2 px-3" onClick={() => setQty(shop.slug, item.product_id, item.variant_id, item.quantity - 1)}><Minus className="h-4 w-4" /></button>
                      <span className="min-w-7 text-center font-bold">{item.quantity}</span>
                      <button aria-label="Increase quantity" className="p-2 px-3" onClick={() => setQty(shop.slug, item.product_id, item.variant_id, item.quantity + 1)}><Plus className="h-4 w-4" /></button>
                    </div>
                    <button className="flex items-center gap-1 text-sm font-semibold text-rose-600 hover:underline" onClick={() => remove(shop.slug, item.product_id, item.variant_id)}>
                      <Trash2 className="h-4 w-4" /> Remove
                    </button>
                  </div>
                </div>
                <strong>{fmtMoney(item.price * item.quantity, shop.currency)}</strong>
              </Card>
            ))}
            <button className="text-sm font-semibold text-slate-500 hover:text-rose-600 hover:underline" onClick={() => clear(shop.slug)}>Clear cart</button>
          </div>
          <Card className="space-y-4 p-6 lg:sticky lg:top-32">
            <h2 className="text-lg font-extrabold">Order summary</h2>
            <FreeShippingBar subtotal={subtotal} />
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Subtotal</dt><dd className="font-bold">{fmtMoney(subtotal, shop.currency)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Shipping</dt><dd className="font-semibold">Calculated at checkout</dd></div>
            </dl>
            <Link to={`/store/${shop.slug}/checkout`} className="block">
              <Button className={cn('w-full', primaryBtn)} size="lg" style={primaryStyle}>Proceed to checkout <ArrowRight className="h-5 w-5" /></Button>
            </Link>
            <Link to={`/store/${shop.slug}`} className="block text-center text-sm font-semibold hover:underline">Continue shopping</Link>
            <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"><ShieldCheck className="h-4 w-4" /> Guest checkout available — no account needed</p>
          </Card>
        </div>
      )}
    </StoreSection>
  );
}

/* ---------------- Checkout ---------------- */

const checkoutSchema = z.object({
  customer_name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(7, 'Enter a valid phone number'),
  address: z.string().min(5, 'Enter your delivery address'),
  city: z.string().min(2, 'Enter your city'),
  shipping_method: z.enum(['standard', 'express']),
  payment_method: z.enum(['sandbox_card', 'cash_on_delivery', 'jazzcash', 'easypaisa']),
});
type CheckoutForm = z.infer<typeof checkoutSchema>;

export function StoreCheckoutPage() {
  const { shop } = useStore();
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const items = useCart((s) => s.carts[shop.slug] || EMPTY_CART);
  const clearCart = useCart((s) => s.clear);
  const subtotal = cartSubtotal(items);

  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [validating, setValidating] = useState(false);
  const idempotencyKey = useRef(uid());
  const cartSignature = useMemo(
    () => items.map((i) => `${i.product_id}:${i.variant_id ?? ''}:${i.quantity}`).join('|'),
    [items],
  );
  const lastSignature = useRef(cartSignature);
  useEffect(() => {
    if (lastSignature.current !== cartSignature) {
      lastSignature.current = cartSignature;
      idempotencyKey.current = uid();
      setCoupon(null);
    }
  }, [cartSignature]);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customer_name: user?.name || '', email: user?.email || '', phone: '', address: '', city: '',
      shipping_method: 'standard', payment_method: 'cash_on_delivery',
    },
  });
  const shippingMethod = watch('shipping_method');
  const paymentMethod = watch('payment_method');

  const discount = coupon?.discount || 0;
  const standardFee = shop.free_shipping_threshold && subtotal - discount >= shop.free_shipping_threshold ? 0 : shop.shipping_fee;
  const shippingFee = shippingMethod === 'express' ? shop.express_shipping_fee : standardFee;
  const tax = ((subtotal - discount) * (shop.tax_percent || 0)) / 100;
  const total = Math.max(0, subtotal - discount) + shippingFee + tax;

  const validateCoupon = async () => {
    if (!couponCode.trim()) return;
    setValidating(true);
    try {
      const res = await StoreApi.validateCoupon(shop.slug, couponCode.trim().toUpperCase(), subtotal);
      if (res.valid) {
        setCoupon({ code: couponCode.trim().toUpperCase(), discount: res.discount });
        toast(res.message || `Coupon applied — you save ${fmtMoney(res.discount, shop.currency)}`);
      } else {
        setCoupon(null);
        toast(res.message || 'This coupon is not valid', 'error');
      }
    } catch (e) { toast(errMsg(e), 'error'); }
    finally { setValidating(false); }
  };

  const placeOrder = useMutation({
    mutationFn: (values: CheckoutForm) => StoreApi.checkout(shop.slug, {
      ...values,
      coupon_code: coupon?.code,
      idempotency_key: idempotencyKey.current,
      items: items.map((i) => ({ product_id: i.product_id, variant_id: i.variant_id ?? undefined, quantity: i.quantity })),
    }),
    onSuccess: (order) => {
      try { sessionStorage.setItem(`sg-order-${order.order_number}`, JSON.stringify(order)); } catch { /* ignore */ }
      clearCart(shop.slug);
      toast('Order placed successfully!');
      navigate(`/store/${shop.slug}/order-confirmation/${order.order_number}`);
    },
    onError: (e) => toast(errMsg(e, 'Checkout failed. Please review your cart and try again.'), 'error'),
  });

  if (items.length === 0) {
    return (
      <StoreSection>
        <Card>
          <EmptyState title="Your cart is empty" message="Add products before checking out."
            action={<Link to={`/store/${shop.slug}`}><Button style={primaryStyle} className={primaryBtn}>Browse products</Button></Link>} />
        </Card>
      </StoreSection>
    );
  }

  const paymentOptions = [
    { value: 'cash_on_delivery', label: 'Cash on Delivery', icon: <Banknote className="h-6 w-6" />, text: 'Pay in cash when your order arrives.' },
    { value: 'jazzcash', label: 'JazzCash', icon: <Smartphone className="h-6 w-6" />, text: shop.contact_phone ? `Send payment to ${shop.contact_phone} (JazzCash) and keep your transaction ID. The shop will confirm your payment.` : 'Send payment via JazzCash to the shop number and keep your transaction ID.' },
    { value: 'easypaisa', label: 'Easypaisa', icon: <Smartphone className="h-6 w-6" />, text: shop.contact_phone ? `Send payment to ${shop.contact_phone} (Easypaisa) and keep your transaction ID. The shop will confirm your payment.` : 'Send payment via Easypaisa to the shop number and keep your transaction ID.' },
    { value: 'sandbox_card', label: 'Card (test mode)', icon: <CreditCard className="h-6 w-6" />, text: 'Sandbox card payment for testing — no real money is charged.' },
  ] as const;

  return (
    <StoreSection>
      <h1 className="text-3xl font-black tracking-tight">Checkout</h1>
      <p className="mt-1 text-slate-500 dark:text-slate-400">
        {user ? `Ordering as ${user.name} (${user.email})` : 'Guest checkout — no account needed. Create one later to track orders easily.'}
      </p>

      <form onSubmit={handleSubmit((v) => placeOrder.mutate(v))} className="mt-8 grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4 p-6">
            <h2 className="font-extrabold">Delivery details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name *" error={errors.customer_name?.message}><Input placeholder="Your full name" autoComplete="name" {...register('customer_name')} /></Field>
              <Field label="Phone / WhatsApp *" error={errors.phone?.message}><Input placeholder="+92 3xx xxxxxxx" autoComplete="tel" {...register('phone')} /></Field>
            </div>
            <Field label="Email *" error={errors.email?.message} hint="Your order confirmation and tracking use this email.">
              <Input type="email" placeholder="you@example.com" autoComplete="email" {...register('email')} />
            </Field>
            <Field label="Delivery address *" error={errors.address?.message}>
              <Textarea rows={2} placeholder="House, street, area…" autoComplete="street-address" {...register('address')} />
            </Field>
            <Field label="City *" error={errors.city?.message}><Input placeholder="e.g. Bahawalpur" autoComplete="address-level2" {...register('city')} /></Field>
          </Card>

          <Card className="space-y-3 p-6">
            <h2 className="font-extrabold">Shipping method</h2>
            {([
              { value: 'standard', label: 'Standard delivery', fee: standardFee, text: standardFee === 0 ? 'Free — your order qualifies!' : 'Regular delivery to your door.' },
              { value: 'express', label: 'Express delivery', fee: shop.express_shipping_fee, text: 'Priority handling and faster delivery.' },
            ] as const).map((opt) => (
              <label key={opt.value} className={cn('flex cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 transition',
                shippingMethod === opt.value ? 'border-[var(--shop-primary)] bg-slate-50 dark:bg-slate-800/60' : 'border-slate-200 dark:border-slate-700')}>
                <input type="radio" value={opt.value} {...register('shipping_method')} className="h-5 w-5 accent-violet-600" />
                <Truck className="h-6 w-6 shrink-0" />
                <span className="flex-1">
                  <span className="block font-bold">{opt.label}</span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">{opt.text}</span>
                </span>
                <strong>{opt.fee === 0 ? 'FREE' : fmtMoney(opt.fee, shop.currency)}</strong>
              </label>
            ))}
          </Card>

          <Card className="space-y-3 p-6">
            <h2 className="font-extrabold">Payment method</h2>
            {paymentOptions.map((opt) => (
              <div key={opt.value}>
                <label className={cn('flex cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 transition',
                  paymentMethod === opt.value ? 'border-[var(--shop-primary)] bg-slate-50 dark:bg-slate-800/60' : 'border-slate-200 dark:border-slate-700')}>
                  <input type="radio" value={opt.value} {...register('payment_method')} className="h-5 w-5 accent-violet-600" />
                  <span className="shrink-0" style={{ color: 'var(--shop-primary)' }}>{opt.icon}</span>
                  <span className="font-bold">{opt.label}</span>
                </label>
                {paymentMethod === opt.value && (
                  <p className="mx-2 mt-2 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">{opt.text}</p>
                )}
              </div>
            ))}
          </Card>
        </div>

        <Card className="space-y-4 p-6 lg:sticky lg:top-32">
          <h2 className="text-lg font-extrabold">Order summary</h2>
          <div className="max-h-64 space-y-3 overflow-y-auto">
            {items.map((item) => (
              <div key={`${item.product_id}:${item.variant_id ?? ''}`} className="flex items-center gap-3 text-sm">
                {item.image_url
                  ? <img src={resolveUrl(item.image_url)} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                  : <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-black dark:bg-slate-800">{item.title.slice(0, 1)}</div>}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{item.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.variant_name ? `${item.variant_name} · ` : ''}Qty {item.quantity}</p>
                </div>
                <strong>{fmtMoney(item.price * item.quantity, shop.currency)}</strong>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="label flex items-center gap-1.5"><TicketPercent className="h-4 w-4" /> Coupon code</p>
            {coupon ? (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">
                <span>{coupon.code} applied</span>
                <button type="button" className="font-bold hover:underline" onClick={() => { setCoupon(null); setCouponCode(''); }}>Remove</button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input placeholder="e.g. WELCOME10" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} className="font-mono" />
                <Button type="button" variant="outline" loading={validating} onClick={validateCoupon}>Apply</Button>
              </div>
            )}
          </div>

          <FreeShippingBar subtotal={subtotal - discount} />

          <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Subtotal</dt><dd className="font-semibold">{fmtMoney(subtotal, shop.currency)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-emerald-600"><dt>Coupon discount</dt><dd className="font-semibold">−{fmtMoney(discount, shop.currency)}</dd></div>}
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Shipping ({shippingMethod})</dt><dd className="font-semibold">{shippingFee === 0 ? 'FREE' : fmtMoney(shippingFee, shop.currency)}</dd></div>
            {tax > 0 && <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Tax ({shop.tax_percent}%)</dt><dd className="font-semibold">{fmtMoney(tax, shop.currency)}</dd></div>}
            <div className="flex justify-between border-t border-slate-200 pt-3 text-lg dark:border-slate-800"><dt className="font-extrabold">Total</dt><dd className="font-extrabold" style={{ color: 'var(--shop-primary)' }}>{fmtMoney(total, shop.currency)}</dd></div>
          </dl>

          <Button type="submit" className={cn('w-full', primaryBtn)} size="lg" style={primaryStyle} loading={placeOrder.isPending}>
            <ShieldCheck className="h-5 w-5" /> Place order · {fmtMoney(total, shop.currency)}
          </Button>
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">Final totals are confirmed by the shop when your order is placed.</p>
        </Card>
      </form>
    </StoreSection>
  );
}

/* ---------------- Order confirmation ---------------- */

export function OrderConfirmationPage() {
  const { shop } = useStore();
  const { orderNumber = '' } = useParams();
  const [order] = useState<Order | null>(() => {
    try {
      const raw = sessionStorage.getItem(`sg-order-${orderNumber}`);
      return raw ? (JSON.parse(raw) as Order) : null;
    } catch { return null; }
  });

  return (
    <StoreSection>
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30">
          <CheckCircle2 className="h-11 w-11" />
        </div>
        <h1 className="mt-6 text-3xl font-black tracking-tight">Thank you! Order placed</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Your order number is <strong className="font-mono">{orderNumber}</strong>. Keep it safe — you can track your order with it anytime.
        </p>
      </div>

      {order ? (
        <Card className="mx-auto mt-8 max-w-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold">Order details</h2>
            <span className="flex gap-2">
              <Badge color={statusColor(order.status)}>{order.status}</Badge>
              <Badge color={statusColor(order.payment_status)}>Payment: {order.payment_status}</Badge>
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 text-sm">
                {item.image_url
                  ? <img src={resolveUrl(item.image_url)} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                  : <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-black dark:bg-slate-800">{item.product_title.slice(0, 1)}</div>}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{item.product_title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.variant_name ? `${item.variant_name} · ` : ''}Qty {item.quantity}</p>
                </div>
                <strong>{fmtMoney(item.line_total, shop.currency)}</strong>
              </div>
            ))}
          </div>
          <dl className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Subtotal</dt><dd className="font-semibold">{fmtMoney(order.subtotal, shop.currency)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between text-emerald-600"><dt>Discount</dt><dd className="font-semibold">−{fmtMoney(order.discount, shop.currency)}</dd></div>}
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Shipping</dt><dd className="font-semibold">{order.shipping_fee === 0 ? 'FREE' : fmtMoney(order.shipping_fee, shop.currency)}</dd></div>
            {order.tax > 0 && <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Tax</dt><dd className="font-semibold">{fmtMoney(order.tax, shop.currency)}</dd></div>}
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base dark:border-slate-800"><dt className="font-extrabold">Total</dt><dd className="font-extrabold">{fmtMoney(order.total, shop.currency)}</dd></div>
          </dl>
          <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60">
            <p><strong>Deliver to:</strong> {order.customer_name}, {order.address}, {order.city}</p>
            <p className="mt-1"><strong>Payment:</strong> {titleCase(order.payment_method)} · <strong>Shipping:</strong> {titleCase(order.shipping_method)}</p>
            {(order.payment_method === 'jazzcash' || order.payment_method === 'easypaisa') && shop.contact_phone && (
              <p className="mt-1">Please send {fmtMoney(order.total, shop.currency)} to <strong>{shop.contact_phone}</strong> ({titleCase(order.payment_method)}) and share your transaction ID with the shop.</p>
            )}
            {order.payment_method === 'cash_on_delivery' && <p className="mt-1">Please keep {fmtMoney(order.total, shop.currency)} ready to pay when your order arrives.</p>}
          </div>
        </Card>
      ) : (
        <Card className="mx-auto mt-8 max-w-2xl p-6 text-center text-sm text-slate-600 dark:text-slate-300">
          We couldn&apos;t load the order details on this device, but your order number above is all you need to track it.
        </Card>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to={`/store/${shop.slug}/track`}><Button variant="outline" size="lg"><Truck className="h-5 w-5" /> Track this order</Button></Link>
        <Link to={`/store/${shop.slug}`}><Button size="lg" style={primaryStyle} className={primaryBtn}>Continue shopping</Button></Link>
      </div>
    </StoreSection>
  );
}

/* ---------------- Track order ---------------- */

export function StoreTrackPage() {
  const { shop } = useStore();
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState('');
  const [result, setResult] = useState<Order | null>(null);
  const [searched, setSearched] = useState(false);

  const track = useMutation({
    mutationFn: () => StoreApi.track(shop.slug, orderNumber.trim(), contact.trim()),
    onSuccess: (order) => { setResult(order); setSearched(true); },
    onError: (e) => { setResult(null); setSearched(true); toast(errMsg(e, 'Order not found. Check the order number and contact.'), 'error'); },
  });

  const steps = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
  const currentStep = result ? steps.indexOf(result.status) : -1;

  return (
    <StoreSection>
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-black tracking-tight">Track your order</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">Enter your order number and the email or phone you used at checkout.</p>
        <Card className="mt-6 p-6">
          <form onSubmit={(e) => { e.preventDefault(); track.mutate(); }} className="grid gap-4 sm:grid-cols-2">
            <Field label="Order number *"><Input placeholder="e.g. SG-1001" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} required className="font-mono" /></Field>
            <Field label="Email or phone *"><Input placeholder="you@example.com" value={contact} onChange={(e) => setContact(e.target.value)} required /></Field>
            <Button type="submit" className={cn('sm:col-span-2', primaryBtn)} size="lg" style={primaryStyle} loading={track.isPending}>
              <PackageSearch className="h-5 w-5" /> Track order
            </Button>
          </form>
        </Card>

        {result && (
          <Card className="mt-6 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-extrabold">Order {result.order_number}</h2>
              <span className="flex gap-2">
                <Badge color={statusColor(result.status)}>{result.status}</Badge>
                <Badge color={statusColor(result.payment_status)}>Payment: {result.payment_status}</Badge>
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Placed {fmtDateTime(result.created_at)} · {titleCase(result.shipping_method)} shipping · {titleCase(result.payment_method)}</p>

            {result.status === 'cancelled' ? (
              <p className="mt-5 rounded-2xl bg-rose-50 px-4 py-3 font-semibold text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">This order was cancelled. Contact the shop if you need help.</p>
            ) : (
              <ol className="mt-7 flex">
                {steps.map((step, i) => (
                  <li key={step} className="relative flex-1 text-center">
                    {i > 0 && <span className={cn('absolute left-[-50%] top-4 h-1 w-full rounded', i <= currentStep ? '' : 'bg-slate-200 dark:bg-slate-700')} style={i <= currentStep ? primaryStyle : undefined} />}
                    <span className={cn('relative mx-auto flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-black',
                      i <= currentStep ? 'border-transparent text-white' : 'border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900')}
                      style={i <= currentStep ? primaryStyle : undefined}>
                      {i < currentStep ? <CheckCircle2 className="h-5 w-5" /> : i + 1}
                    </span>
                    <span className={cn('mt-2 block text-xs font-bold capitalize', i <= currentStep ? '' : 'text-slate-400')}>{step}</span>
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-7 space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
              {result.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 text-sm">
                  {item.image_url
                    ? <img src={resolveUrl(item.image_url)} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                    : <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-black dark:bg-slate-800">{item.product_title.slice(0, 1)}</div>}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{item.product_title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.variant_name ? `${item.variant_name} · ` : ''}Qty {item.quantity}</p>
                  </div>
                  <strong>{fmtMoney(item.line_total, shop.currency)}</strong>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                <span className="font-extrabold">Total</span>
                <strong>{fmtMoney(result.total, shop.currency)}</strong>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Deliver to: {result.customer_name}, {result.address}, {result.city}</p>
            </div>

            {(result.status_history || []).length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
                <h3 className="mb-3 font-extrabold">Updates</h3>
                <ol className="relative space-y-4 border-l-2 border-slate-200 pl-6 dark:border-slate-700">
                  {result.status_history.map((h, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-slate-900" style={primaryStyle} />
                      <p className="font-bold capitalize">{h.status}</p>
                      {h.note && <p className="text-sm text-slate-600 dark:text-slate-300">{h.note}</p>}
                      <p className="text-xs text-slate-400">{fmtDateTime(h.created_at)}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Card>
        )}
        {searched && !result && !track.isPending && (
          <Card className="mt-6"><EmptyState title="Order not found" message="Double-check the order number and the email or phone used at checkout, then try again." /></Card>
        )}
      </div>
    </StoreSection>
  );
}

/* ---------------- Wishlist ---------------- */

export function StoreWishlistPage() {
  const { shop } = useStore();
  const wishIds = useCart((s) => s.wishlist[shop.slug] || EMPTY_WISH);
  const products = useQuery({
    queryKey: ['store-products', shop.slug, 'wishlist-source'],
    queryFn: () => StoreApi.products(shop.slug, { page: 1, page_size: 100, sort: 'newest' }),
  });
  const wished = (products.data?.items || []).filter((p) => wishIds.includes(p.id));

  return (
    <StoreSection>
      <h1 className="flex items-center gap-2.5 text-3xl font-black tracking-tight"><Heart className="h-8 w-8 fill-rose-500 text-rose-500" /> Your wishlist</h1>
      <p className="mt-1 text-slate-500 dark:text-slate-400">{wishIds.length} saved item(s) at {shop.name} — saved on this device.</p>
      {products.isLoading ? (
        <div className="mt-8"><SkeletonRows n={3} /></div>
      ) : products.error ? (
        <div className="mt-8"><ErrorState error={products.error} onRetry={() => products.refetch()} /></div>
      ) : wished.length === 0 ? (
        <Card className="mt-8">
          <EmptyState title="Nothing saved yet" message="Tap the heart on any product to save it here for later."
            action={<Link to={`/store/${shop.slug}`}><Button style={primaryStyle} className={primaryBtn}>Browse products</Button></Link>} />
        </Card>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {wished.map((p) => <ProductCard key={p.id} product={p} shop={shop} />)}
        </div>
      )}
    </StoreSection>
  );
}

/* ---------------- Info pages ---------------- */

export function StoreAboutPage() {
  const { shop } = useStore();
  return (
    <StoreSection>
      <div className="mx-auto max-w-3xl">
        {shop.banner_url && <img src={resolveUrl(shop.banner_url)} alt={shop.name} className="mb-8 aspect-[16/7] w-full rounded-3xl object-cover" />}
        <h1 className="text-3xl font-black tracking-tight">About {shop.name}</h1>
        {shop.category && <Badge color="violet" className="mt-3">{shop.category}</Badge>}
        <p className="mt-5 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
          {shop.about || `Welcome to ${shop.name}! We bring you quality products at honest prices, with friendly service and delivery to your door. Thank you for shopping with us.`}
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            { icon: <Truck className="h-6 w-6" />, title: 'Home delivery', text: shop.free_shipping_threshold ? `Free standard delivery on orders over ${fmtMoney(shop.free_shipping_threshold, shop.currency)}.` : 'Standard and express delivery options at checkout.' },
            { icon: <ShieldCheck className="h-6 w-6" />, title: 'Flexible payment', text: 'Cash on delivery, JazzCash, Easypaisa and card.' },
            { icon: <ShoppingCart className="h-6 w-6" />, title: 'Order tracking', text: 'Follow your order from confirmation to delivery.' },
          ].map((b) => (
            <Card key={b.title} className="p-5">
              <span style={{ color: 'var(--shop-primary)' }}>{b.icon}</span>
              <p className="mt-2 font-bold">{b.title}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{b.text}</p>
            </Card>
          ))}
        </div>
        <Link to={`/store/${shop.slug}`} className="mt-8 inline-block"><Button size="lg" style={primaryStyle} className={primaryBtn}>Shop now <ArrowRight className="h-5 w-5" /></Button></Link>
      </div>
    </StoreSection>
  );
}

export function StoreContactPage() {
  const { shop } = useStore();
  const [message, setMessage] = useState('');
  const [subject, setSubject] = useState('');
  return (
    <StoreSection>
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-black tracking-tight">Contact {shop.name}</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">Questions about a product or your order? Reach out — we&apos;re happy to help.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {shop.contact_phone && (
            <Card className="p-5">
              <Phone className="h-6 w-6" style={{ color: 'var(--shop-primary)' }} />
              <p className="mt-2 font-bold">Phone / WhatsApp</p>
              <a href={`tel:${shop.contact_phone}`} className="mt-1 block text-sm font-semibold hover:underline">{shop.contact_phone}</a>
            </Card>
          )}
          {shop.contact_email && (
            <Card className="p-5">
              <Mail className="h-6 w-6" style={{ color: 'var(--shop-primary)' }} />
              <p className="mt-2 font-bold">Email</p>
              <a href={`mailto:${shop.contact_email}`} className="mt-1 block break-all text-sm font-semibold hover:underline">{shop.contact_email}</a>
            </Card>
          )}
          {shop.address && (
            <Card className="p-5">
              <MapPin className="h-6 w-6" style={{ color: 'var(--shop-primary)' }} />
              <p className="mt-2 font-bold">Address</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{shop.address}</p>
            </Card>
          )}
        </div>
        {shop.contact_email ? (
          <Card className="mt-6 space-y-4 p-6">
            <h2 className="font-extrabold">Send us a message</h2>
            <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Question about my order" /></Field>
            <Field label="Message"><Textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help?" /></Field>
            <a href={`mailto:${shop.contact_email}?subject=${encodeURIComponent(subject || `Message for ${shop.name}`)}&body=${encodeURIComponent(message)}`}>
              <Button size="lg" style={primaryStyle} className={primaryBtn}><Mail className="h-5 w-5" /> Send via email</Button>
            </a>
          </Card>
        ) : (
          <Card className="mt-6 p-6 text-sm text-slate-600 dark:text-slate-300">
            The fastest way to reach us is by phone{shop.contact_phone ? <> at <strong>{shop.contact_phone}</strong></> : ''}. For order updates, use the <Link to={`/store/${shop.slug}/track`} className="font-bold hover:underline">order tracking page</Link>.
          </Card>
        )}
      </div>
    </StoreSection>
  );
}

export function StoreShippingPage() {
  const { shop } = useStore();
  return (
    <StoreSection>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Shipping &amp; returns</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">Everything about delivery and returns at {shop.name}.</p>
        </div>
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-extrabold"><Truck className="h-5 w-5" style={{ color: 'var(--shop-primary)' }} /> Delivery options</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Standard delivery</dt><dd className="font-bold">{fmtMoney(shop.shipping_fee, shop.currency)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Express delivery</dt><dd className="font-bold">{fmtMoney(shop.express_shipping_fee, shop.currency)}</dd></div>
            {shop.free_shipping_threshold != null && (
              <div className="flex justify-between"><dt className="text-slate-500 dark:text-slate-400">Free standard delivery</dt><dd className="font-bold">Orders over {fmtMoney(shop.free_shipping_threshold, shop.currency)}</dd></div>
            )}
          </dl>
          <p className="mt-4 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
            {shop.shipping_info || 'Orders are packed with care and dispatched as quickly as possible. You can follow your order status anytime on the tracking page using your order number.'}
          </p>
          <Link to={`/store/${shop.slug}/track`} className="mt-4 inline-block text-sm font-bold hover:underline">Track your order</Link>
        </Card>
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-extrabold"><ShieldCheck className="h-5 w-5" style={{ color: 'var(--shop-primary)' }} /> Returns &amp; exchanges</h2>
          <p className="mt-4 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
            {shop.returns_info || 'If something arrives damaged or different from what you ordered, contact us within 7 days of delivery and we will arrange an exchange or refund. Items should be unused and in their original packaging.'}
          </p>
          {shop.contact_phone && <p className="mt-3 text-sm">Questions? Call or WhatsApp us at <strong>{shop.contact_phone}</strong>.</p>}
          <p className="mt-2 text-xs text-slate-400">Last updated {fmtDate(shop.created_at)} · {shop.name}</p>
        </Card>
      </div>
    </StoreSection>
  );
}
