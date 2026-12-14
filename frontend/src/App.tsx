import { Suspense, lazy, type ComponentType } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { Compass } from 'lucide-react';
import Landing from './pages/Landing';
import { AdminLayout, MerchantLayout, RequireAuth } from './components/layouts';
import { Button, SkeletonRows, Toasts } from './components/ui';

// Route-level code splitting keeps the initial bundle small.
const page = (loader: () => Promise<Record<string, unknown>>, name: string) =>
  lazy(async () => ({ default: (await loader())[name] as ComponentType }));

const LoginPage = page(() => import('./pages/Auth'), 'LoginPage');
const SignupPage = page(() => import('./pages/Auth'), 'SignupPage');
const ForgotPasswordPage = page(() => import('./pages/Auth'), 'ForgotPasswordPage');
const ResetPasswordPage = page(() => import('./pages/Auth'), 'ResetPasswordPage');
const OverviewPage = lazy(() => import('./pages/merchant/Overview'));
const ProductsPage = page(() => import('./pages/merchant/Products'), 'ProductsPage');
const ProductFormPage = page(() => import('./pages/merchant/Products'), 'ProductFormPage');
const CategoriesPage = page(() => import('./pages/merchant/Catalog'), 'CategoriesPage');
const CouponsPage = page(() => import('./pages/merchant/Catalog'), 'CouponsPage');
const ReviewsPage = page(() => import('./pages/merchant/Catalog'), 'ReviewsPage');
const AiStudioPage = page(() => import('./pages/merchant/AI'), 'AiStudioPage');
const BulkAiPage = page(() => import('./pages/merchant/AI'), 'BulkAiPage');
const AiAssistantPage = page(() => import('./pages/merchant/AI'), 'AiAssistantPage');
const InventoryPage = page(() => import('./pages/merchant/Operations'), 'InventoryPage');
const OrdersPage = page(() => import('./pages/merchant/Operations'), 'OrdersPage');
const OrderDetailPage = page(() => import('./pages/merchant/Operations'), 'OrderDetailPage');
const CustomersPage = page(() => import('./pages/merchant/Operations'), 'CustomersPage');
const CustomerDetailPage = page(() => import('./pages/merchant/Operations'), 'CustomerDetailPage');
const AnalyticsPage = page(() => import('./pages/merchant/Manage'), 'AnalyticsPage');
const NotificationsPage = page(() => import('./pages/merchant/Manage'), 'NotificationsPage');
const ShopBuilderPage = page(() => import('./pages/merchant/Manage'), 'ShopBuilderPage');
const TeamPage = page(() => import('./pages/merchant/Manage'), 'TeamPage');
const AdminOverviewPage = page(() => import('./pages/admin/Admin'), 'AdminOverviewPage');
const AdminUsersPage = page(() => import('./pages/admin/Admin'), 'AdminUsersPage');
const AdminShopsPage = page(() => import('./pages/admin/Admin'), 'AdminShopsPage');
const AdminActivityPage = page(() => import('./pages/admin/Admin'), 'AdminActivityPage');
const StoreLayout = page(() => import('./pages/store/Storefront'), 'StoreLayout');
const StoreHomePage = page(() => import('./pages/store/Storefront'), 'StoreHomePage');
const StoreProductPage = page(() => import('./pages/store/Storefront'), 'StoreProductPage');
const StoreCartPage = page(() => import('./pages/store/StorePages'), 'StoreCartPage');
const StoreCheckoutPage = page(() => import('./pages/store/StorePages'), 'StoreCheckoutPage');
const OrderConfirmationPage = page(() => import('./pages/store/StorePages'), 'OrderConfirmationPage');
const StoreTrackPage = page(() => import('./pages/store/StorePages'), 'StoreTrackPage');
const StoreWishlistPage = page(() => import('./pages/store/StorePages'), 'StoreWishlistPage');
const StoreAboutPage = page(() => import('./pages/store/StorePages'), 'StoreAboutPage');
const StoreContactPage = page(() => import('./pages/store/StorePages'), 'StoreContactPage');
const StoreShippingPage = page(() => import('./pages/store/StorePages'), 'StoreShippingPage');

function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-900/30">
        <Compass className="h-10 w-10" />
      </div>
      <h1 className="mt-6 text-5xl font-black tracking-tight">404</h1>
      <p className="mt-2 max-w-md text-slate-600 dark:text-slate-300">This page doesn&apos;t exist — it may have moved, or the link is incorrect.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/"><Button size="lg">Go home</Button></Link>
        <Link to="/store/urbankart"><Button size="lg" variant="outline">Visit a demo store</Button></Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <>
      <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-16"><SkeletonRows n={5} /></div>}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route path="/app" element={<RequireAuth><MerchantLayout /></RequireAuth>}>
          <Route index element={<OverviewPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<ProductFormPage />} />
          <Route path="products/:id/edit" element={<ProductFormPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="ai-studio" element={<AiStudioPage />} />
          <Route path="bulk-ai" element={<BulkAiPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:oid" element={<OrderDetailPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:cid" element={<CustomerDetailPage />} />
          <Route path="coupons" element={<CouponsPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="ai-assistant" element={<AiAssistantPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="shop-builder" element={<ShopBuilderPage />} />
          <Route path="team" element={<TeamPage />} />
        </Route>

        <Route path="/admin" element={<RequireAuth adminOnly><AdminLayout /></RequireAuth>}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="shops" element={<AdminShopsPage />} />
          <Route path="activity" element={<AdminActivityPage />} />
        </Route>

        <Route path="/store/:slug" element={<StoreLayout />}>
          <Route index element={<StoreHomePage />} />
          <Route path="product/:pslug" element={<StoreProductPage />} />
          <Route path="cart" element={<StoreCartPage />} />
          <Route path="checkout" element={<StoreCheckoutPage />} />
          <Route path="order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
          <Route path="track" element={<StoreTrackPage />} />
          <Route path="wishlist" element={<StoreWishlistPage />} />
          <Route path="about" element={<StoreAboutPage />} />
          <Route path="contact" element={<StoreContactPage />} />
          <Route path="shipping" element={<StoreShippingPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      <Toasts />
    </>
  );
}
