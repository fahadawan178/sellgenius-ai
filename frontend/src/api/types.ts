export type Role = 'platform_admin' | 'merchant' | 'customer';
export type ShopRole = 'owner' | 'manager' | 'staff';

export interface User { id: number; name: string; email: string; role: Role; is_active: boolean; created_at: string }
export interface AuthResponse { access_token: string; refresh_token: string; user: User }

export interface Shop {
  id: number; owner_id: number; name: string; slug: string; category?: string | null;
  logo_url?: string | null; banner_url?: string | null;
  primary_color?: string | null; accent_color?: string | null;
  announcement?: string | null; about?: string | null;
  contact_email?: string | null; contact_phone?: string | null; address?: string | null;
  shipping_info?: string | null; returns_info?: string | null;
  currency: string; shipping_fee: number; free_shipping_threshold?: number | null;
  express_shipping_fee: number; tax_percent: number; is_active: boolean;
  brand_tone?: string | null; brand_audience?: string | null;
  created_at: string; my_role?: ShopRole;
  categories?: Category[];
  owner_name?: string; products_count?: number; orders_count?: number; revenue?: number;
}

export interface Category {
  id: number; shop_id: number; name: string; slug: string;
  description?: string | null; image_url?: string | null;
  sort_order: number; is_active: boolean; product_count: number;
}

export interface ProductImage { id: number; url: string; alt?: string | null; sort_order: number }
export interface Variant { id?: number; name: string; sku?: string | null; price_delta: number; stock_quantity: number }

export interface Product {
  id: number; shop_id: number; category_id?: number | null; category_name?: string | null;
  title: string; slug: string; short_description?: string | null; description?: string | null;
  price: number; compare_at_price?: number | null; cost_price?: number | null; sku?: string | null;
  tags: string[]; seo_title?: string | null; seo_description?: string | null;
  status: 'draft' | 'published' | 'archived'; featured: boolean;
  stock_quantity: number; low_stock_threshold: number;
  images: ProductImage[]; variants: Variant[];
  rating_avg: number; rating_count: number; created_at: string; updated_at: string;
  related?: Product[];
}

export interface Paginated<T> { items: T[]; total: number; page: number; page_size: number }

export interface InventoryItem {
  product_id: number; title: string; sku?: string | null; image_url?: string | null;
  stock_quantity: number; low_stock_threshold: number; status: 'in' | 'low' | 'out' | string;
}
export interface Movement { id: number; product_id: number; product_title: string; delta: number; reason?: string | null; created_at: string }

export interface Coupon {
  id: number; code: string; type: 'percent' | 'fixed'; value: number;
  min_order: number; max_uses?: number | null; used_count: number;
  expires_at?: string | null; is_active: boolean;
}

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export interface OrderItem {
  id: number; product_id: number; product_title: string; variant_name?: string | null;
  unit_price: number; quantity: number; line_total: number; image_url?: string | null;
}
export interface Order {
  id: number; order_number: string; shop_id: number; customer_id?: number | null;
  customer_name: string; email: string; phone: string; address: string; city: string;
  shipping_method: 'standard' | 'express';
  payment_method: 'sandbox_card' | 'cash_on_delivery' | 'jazzcash' | 'easypaisa';
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded';
  status: OrderStatus; subtotal: number; discount: number; shipping_fee: number;
  tax: number; total: number; coupon_code?: string | null; internal_note?: string | null;
  items: OrderItem[]; status_history: { status: string; note?: string | null; created_at: string }[];
  created_at: string;
}

export interface Customer {
  id: number; name: string; email: string; phone?: string | null; city?: string | null;
  orders_count: number; total_spent: number; created_at: string; orders?: Order[];
}

export interface Review {
  id: number; product_id: number; product_title?: string; name: string;
  rating: number; comment: string; status: 'approved' | 'pending' | 'hidden'; created_at: string;
}

export interface AppNotification {
  id: number; type: string; title: string; message: string;
  shop_id?: number | null; is_read: boolean; created_at: string;
}

export interface Member { id: number; user_id: number; name: string; email: string; role: ShopRole }
export interface AuditEntry { id: number; user_name: string; action: string; detail?: string | null; created_at: string }

export interface SalesPoint { date: string; revenue: number; orders: number }
export interface Overview {
  revenue: number; orders: number; customers: number; products: number; low_stock: number;
  avg_order_value: number; sales_by_day: SalesPoint[];
  top_products: { product_id: number; title: string; image_url?: string | null; units: number; revenue: number }[];
  recent_orders: Order[];
  status_breakdown: { status: string; count: number }[];
  category_sales: { category: string; revenue: number; units: number }[];
}

export interface AiOutput {
  title: string; short_description: string; description: string; bullets: string[];
  seo_title: string; seo_description: string; tags: string[];
}
export interface Generation {
  id: number; shop_id: number; product_id?: number | null;
  mode: 'openai' | 'local'; status: 'draft' | 'applied';
  input: Record<string, unknown>; output: AiOutput; created_at: string;
}
export interface Insights {
  summary: { revenue_30d: number; orders_30d: number; low_stock: number; draft_products: number; missing_images: number; missing_seo: number };
  insights: { type: string; title: string; detail: string; severity: 'info' | 'warning' | 'success'; action?: string | null }[];
}

export interface AdminStats {
  users: number; shops: number; products: number; orders: number; revenue: number;
  ai_generations: number; sales_by_day: SalesPoint[]; recent_shops: Shop[]; recent_users: User[];
}
