import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Store } from 'lucide-react';
import { useCurrentShop } from '../lib/hooks';
import { Button, Card, EmptyState, ErrorState, SkeletonRows } from './ui';
import { CreateShopDialog } from './layouts';

/** Wraps merchant pages: handles no-shop / loading / error states. */
export function ShopGate({ children }: { children: ReactNode }) {
  const { shop, isLoading, error, refetch } = useCurrentShop();
  const [createOpen, setCreateOpen] = useState(false);
  if (isLoading) return <SkeletonRows n={5} />;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!shop) {
    return (
      <>
        <Card>
          <EmptyState
            title="You don't have a shop yet"
            message="Create your first shop to start adding products, generating AI content and receiving orders."
            action={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> Create your first shop</Button>}
          />
        </Card>
        <CreateShopDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      </>
    );
  }
  if (!shop.is_active) {
    return (
      <Card>
        <EmptyState
          title="This shop is suspended"
          message="A platform administrator has suspended this shop, so merchant features are unavailable. Please contact support if you believe this is a mistake."
        />
      </Card>
    );
  }
  return <>{children}</>;
}

export function ChartCard({ title, subtitle, children, action, className }: { title: string; subtitle?: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <Card className={`p-5 ${className || ''}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-extrabold">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

export const CHART_COLORS = ['#7c3aed', '#4f46e5', '#db2777', '#f59e0b', '#10b981', '#0ea5e9', '#f43f5e', '#64748b'];

export function StoreLinkHint() {
  const { shop } = useCurrentShop();
  if (!shop) return null;
  return (
    <Link to={`/store/${shop.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
      <Store className="h-4 w-4" /> /store/{shop.slug}
    </Link>
  );
}
