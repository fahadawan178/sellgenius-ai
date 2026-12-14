import { beforeEach, describe, expect, it } from 'vitest';
import { cartCount, cartSubtotal, useCart } from './cart';

const item = (overrides = {}) => ({
  product_id: 1, title: 'Tee', slug: 'tee', price: 1000, quantity: 1, stock: 5, ...overrides,
});

describe('cart store', () => {
  beforeEach(() => useCart.setState({ carts: {}, wishlist: {} }));

  it('adds items per shop and merges duplicates', () => {
    useCart.getState().add('urbankart', item());
    useCart.getState().add('urbankart', item({ quantity: 2 }));
    useCart.getState().add('technova', item({ product_id: 9 }));
    expect(useCart.getState().carts['urbankart']).toHaveLength(1);
    expect(cartCount(useCart.getState().carts['urbankart'])).toBe(3);
    expect(cartSubtotal(useCart.getState().carts['urbankart'])).toBe(3000);
    expect(useCart.getState().carts['technova']).toHaveLength(1);
  });

  it('caps quantity at stock and removes at zero', () => {
    useCart.getState().add('urbankart', item({ quantity: 99 }));
    expect(useCart.getState().carts['urbankart'][0].quantity).toBe(5);
    useCart.getState().setQty('urbankart', 1, null, 0);
    expect(useCart.getState().carts['urbankart']).toHaveLength(0);
  });

  it('keeps variants as separate lines', () => {
    useCart.getState().add('urbankart', item({ variant_id: 1, variant_name: 'S' }));
    useCart.getState().add('urbankart', item({ variant_id: 2, variant_name: 'L' }));
    expect(useCart.getState().carts['urbankart']).toHaveLength(2);
    useCart.getState().remove('urbankart', 1, 1);
    expect(useCart.getState().carts['urbankart'][0].variant_id).toBe(2);
  });

  it('toggles wishlist per shop', () => {
    useCart.getState().toggleWish('urbankart', 7);
    expect(useCart.getState().wishlist['urbankart']).toEqual([7]);
    useCart.getState().toggleWish('urbankart', 7);
    expect(useCart.getState().wishlist['urbankart']).toEqual([]);
  });
});
