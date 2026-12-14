import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShopApi } from '../api/client';
import { useAuth, useShopStore } from '../store/auth';
import type { Shop } from '../api/types';

/** Current merchant shop (persisted selection, falls back to first shop). */
export function useCurrentShop() {
  const user = useAuth((s) => s.user);
  const selectedShopId = useShopStore((s) => s.selectedShopId);
  const setSelectedShopId = useShopStore((s) => s.setSelectedShopId);
  const query = useQuery({
    queryKey: ['shops', 'mine'],
    queryFn: ShopApi.mine,
    enabled: !!user && user.role !== 'platform_admin',
  });
  const shops: Shop[] = query.data || [];
  const shop = shops.find((s) => s.id === selectedShopId) || shops[0] || null;

  useEffect(() => {
    if (shop && shop.id !== selectedShopId) setSelectedShopId(shop.id);
  }, [shop, selectedShopId, setSelectedShopId]);

  return {
    shops,
    shop,
    shopId: shop?.id ?? 0,
    role: shop?.my_role,
    isOwner: shop?.my_role === 'owner',
    canEdit: shop?.my_role === 'owner' || shop?.my_role === 'manager',
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    setSelectedShopId,
  };
}

export function useDebounced<T>(value: T, delay = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}
