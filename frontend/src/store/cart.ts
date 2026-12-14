import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  product_id: number;
  variant_id?: number | null;
  variant_name?: string | null;
  title: string;
  slug: string;
  price: number;
  image_url?: string | null;
  quantity: number;
  stock?: number;
}

export const EMPTY_CART: CartItem[] = [];
export const EMPTY_WISH: number[] = [];

const keyOf = (i: Pick<CartItem, 'product_id' | 'variant_id'>) => `${i.product_id}:${i.variant_id ?? ''}`;

interface CartState {
  carts: Record<string, CartItem[]>;
  wishlist: Record<string, number[]>;
  add: (shop: string, item: CartItem) => void;
  remove: (shop: string, productId: number, variantId?: number | null) => void;
  setQty: (shop: string, productId: number, variantId: number | null | undefined, qty: number) => void;
  clear: (shop: string) => void;
  toggleWish: (shop: string, productId: number) => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      carts: {},
      wishlist: {},
      add: (shop, item) =>
        set((s) => {
          const items = [...(s.carts[shop] || [])];
          const idx = items.findIndex((i) => keyOf(i) === keyOf(item));
          if (idx >= 0) {
            const max = items[idx].stock ?? item.stock ?? Infinity;
            items[idx] = { ...items[idx], quantity: Math.min(items[idx].quantity + item.quantity, max || Infinity) };
          } else {
            items.push({ ...item, quantity: Math.min(item.quantity, item.stock ?? Infinity) || item.quantity });
          }
          return { carts: { ...s.carts, [shop]: items } };
        }),
      remove: (shop, productId, variantId) =>
        set((s) => ({
          carts: {
            ...s.carts,
            [shop]: (s.carts[shop] || []).filter((i) => !(i.product_id === productId && (i.variant_id ?? null) === (variantId ?? null))),
          },
        })),
      setQty: (shop, productId, variantId, qty) =>
        set((s) => ({
          carts: {
            ...s.carts,
            [shop]: (s.carts[shop] || [])
              .map((i) =>
                i.product_id === productId && (i.variant_id ?? null) === (variantId ?? null)
                  ? { ...i, quantity: Math.max(0, Math.min(qty, i.stock ?? Infinity)) }
                  : i,
              )
              .filter((i) => i.quantity > 0),
          },
        })),
      clear: (shop) => set((s) => ({ carts: { ...s.carts, [shop]: [] } })),
      toggleWish: (shop, productId) =>
        set((s) => {
          const list = s.wishlist[shop] || [];
          return {
            wishlist: {
              ...s.wishlist,
              [shop]: list.includes(productId) ? list.filter((id) => id !== productId) : [...list, productId],
            },
          };
        }),
    }),
    { name: 'sg-cart' },
  ),
);

export const cartCount = (items: CartItem[] = []) => items.reduce((a, i) => a + i.quantity, 0);
export const cartSubtotal = (items: CartItem[] = []) => items.reduce((a, i) => a + i.price * i.quantity, 0);
