import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { API_URL } from '../lib/utils';
import { useAuth } from '../store/auth';
import type {
  AdminStats, AppNotification, AuditEntry, AuthResponse, Category, Coupon, Customer,
  Generation, Insights, InventoryItem, Member, Movement, Order, Overview, Paginated,
  Product, Review, Shop, User,
} from './types';

export const api = axios.create({ baseURL: API_URL, timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = useAuth.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<string | null> | null = null;

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url || '';
    if (
      error.response?.status === 401 && original && !original._retry &&
      !url.includes('/auth/login') && !url.includes('/auth/register') && !url.includes('/auth/refresh')
    ) {
      original._retry = true;
      const refreshToken = useAuth.getState().refreshToken;
      if (refreshToken) {
        refreshing ??= axios
          .post(`${API_URL}/auth/refresh`, { refresh_token: refreshToken })
          .then((r) => {
            useAuth.getState().setTokens(r.data.access_token, r.data.refresh_token);
            return r.data.access_token as string;
          })
          .catch(() => {
            useAuth.getState().logout();
            return null;
          })
          .finally(() => { refreshing = null; });
        const token = await refreshing;
        if (token) {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        }
      } else {
        useAuth.getState().logout();
      }
    }
    return Promise.reject(error);
  },
);

const get = async <T>(url: string, params?: Record<string, unknown>): Promise<T> =>
  (await api.get<T>(url, { params })).data;
const post = async <T>(url: string, body?: unknown): Promise<T> => (await api.post<T>(url, body)).data;
const patch = async <T>(url: string, body?: unknown): Promise<T> => (await api.patch<T>(url, body)).data;
const del = async <T>(url: string): Promise<T> => (await api.delete<T>(url)).data;

export const AuthApi = {
  register: (name: string, email: string, password: string) =>
    post<AuthResponse>('/auth/register', { name, email, password }),
  login: (email: string, password: string) => post<AuthResponse>('/auth/login', { email, password }),
  logout: () => post<{ message: string }>('/auth/logout'),
  me: () => get<User>('/auth/me'),
  updateMe: (name: string) => patch<User>('/auth/me', { name }),
  changePassword: (current_password: string, new_password: string) =>
    post('/auth/change-password', { current_password, new_password }),
  forgot: (email: string) => post<{ message: string; dev_reset_token?: string }>('/auth/forgot-password', { email }),
  reset: (token: string, new_password: string) => post('/auth/reset-password', { token, new_password }),
  myOrders: () => get<Order[]>('/orders/mine'),
};

export const ShopApi = {
  create: (body: { name: string; slug?: string; category?: string }) => post<Shop>('/shops', body),
  mine: () => get<Shop[]>('/shops/mine'),
  get: (id: number) => get<Shop>(`/shops/${id}`),
  update: (id: number, body: Partial<Shop>) => patch<Shop>(`/shops/${id}`, body),
  members: (id: number) => get<Member[]>(`/shops/${id}/members`),
  addMember: (id: number, email: string, role: string) => post<Member>(`/shops/${id}/members`, { email, role }),
  removeMember: (id: number, memberId: number) => del(`/shops/${id}/members/${memberId}`),
  audit: (id: number) => get<AuditEntry[]>(`/shops/${id}/audit`),
  uploadImage: async (id: number, file: File): Promise<{ url: string }> => {
    const fd = new FormData();
    fd.append('file', file);
    return (await api.post(`/shops/${id}/uploads/image`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
};

export const CategoryApi = {
  list: (shopId: number) => get<Category[]>(`/shops/${shopId}/categories`),
  create: (shopId: number, body: Partial<Category>) => post<Category>(`/shops/${shopId}/categories`, body),
  update: (shopId: number, cid: number, body: Partial<Category>) => patch<Category>(`/shops/${shopId}/categories/${cid}`, body),
  remove: (shopId: number, cid: number) => del(`/shops/${shopId}/categories/${cid}`),
};

export interface ProductPayload {
  title: string; category_id?: number | null; short_description?: string; description?: string;
  price: number; compare_at_price?: number | null; cost_price?: number | null; sku?: string;
  tags: string[]; seo_title?: string; seo_description?: string;
  status: string; featured: boolean; stock_quantity: number; low_stock_threshold: number;
  images: string[]; variants: { name: string; sku?: string; price_delta: number; stock_quantity: number }[];
}

export const ProductApi = {
  list: (shopId: number, params: Record<string, unknown>) =>
    get<Paginated<Product>>(`/shops/${shopId}/products`, params),
  get: (shopId: number, pid: number) => get<Product>(`/shops/${shopId}/products/${pid}`),
  create: (shopId: number, body: ProductPayload) => post<Product>(`/shops/${shopId}/products`, body),
  update: (shopId: number, pid: number, body: Partial<ProductPayload>) =>
    patch<Product>(`/shops/${shopId}/products/${pid}`, body),
  remove: (shopId: number, pid: number) => del(`/shops/${shopId}/products/${pid}`),
  bulk: (shopId: number, action: string, ids: number[]) =>
    post(`/shops/${shopId}/products/bulk`, { action, ids }),
  exportCsv: async (shopId: number): Promise<Blob> =>
    (await api.get(`/shops/${shopId}/products/export.csv`, { responseType: 'blob' })).data,
  importCsv: async (shopId: number, file: File): Promise<{ created: number; errors: string[] }> => {
    const fd = new FormData();
    fd.append('file', file);
    return (await api.post(`/shops/${shopId}/products/import`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
};

export const InventoryApi = {
  list: (shopId: number, params: Record<string, unknown>) => get<InventoryItem[]>(`/shops/${shopId}/inventory`, params),
  adjust: (shopId: number, productId: number, delta: number, reason: string) =>
    post<InventoryItem>(`/shops/${shopId}/inventory/${productId}/adjust`, { delta, reason }),
  movements: (shopId: number) => get<Movement[]>(`/shops/${shopId}/inventory/movements`),
};

export const CouponApi = {
  list: (shopId: number) => get<Coupon[]>(`/shops/${shopId}/coupons`),
  create: (shopId: number, body: Partial<Coupon>) => post<Coupon>(`/shops/${shopId}/coupons`, body),
  update: (shopId: number, cid: number, body: Partial<Coupon>) => patch<Coupon>(`/shops/${shopId}/coupons/${cid}`, body),
  remove: (shopId: number, cid: number) => del(`/shops/${shopId}/coupons/${cid}`),
};

export const OrderApi = {
  list: (shopId: number, params: Record<string, unknown>) => get<Paginated<Order>>(`/shops/${shopId}/orders`, params),
  get: (shopId: number, oid: number) => get<Order>(`/shops/${shopId}/orders/${oid}`),
  update: (shopId: number, oid: number, body: { status?: string; payment_status?: string; internal_note?: string }) =>
    patch<Order>(`/shops/${shopId}/orders/${oid}`, body),
};

export const CustomerApi = {
  list: (shopId: number, search?: string) => get<Customer[]>(`/shops/${shopId}/customers`, search ? { search } : undefined),
  get: (shopId: number, cid: number) => get<Customer>(`/shops/${shopId}/customers/${cid}`),
};

export const ReviewApi = {
  list: (shopId: number, status?: string) =>
    get<Review[]>(`/shops/${shopId}/reviews`, status && status !== 'all' ? { status } : undefined),
  update: (shopId: number, rid: number, status: string) => patch<Review>(`/shops/${shopId}/reviews/${rid}`, { status }),
};

export const NotificationApi = {
  list: () => get<{ items: AppNotification[]; unread: number }>('/notifications'),
  read: (id: number) => post(`/notifications/${id}/read`),
  readAll: () => post('/notifications/read-all'),
};

export const AnalyticsApi = {
  overview: (shopId: number, days = 30) => get<Overview>(`/shops/${shopId}/analytics/overview`, { days }),
  exportCsv: async (shopId: number): Promise<Blob> =>
    (await api.get(`/shops/${shopId}/analytics/export.csv`, { responseType: 'blob' })).data,
};

export interface AiGenerateBody {
  product_id?: number; name: string; category?: string; features: string[];
  materials?: string; audience?: string; language: string; tone: string; keywords: string[];
}

export const AiApi = {
  generate: (shopId: number, body: AiGenerateBody) => post<Generation>(`/shops/${shopId}/ai/generate`, body),
  generations: (shopId: number) => get<Generation[]>(`/shops/${shopId}/ai/generations`),
  apply: (shopId: number, gid: number, product_id: number, fields: string[]) =>
    post<Product>(`/shops/${shopId}/ai/generations/${gid}/apply`, { product_id, fields }),
  bulk: (shopId: number, product_ids: number[], language: string, tone: string) =>
    post<{ generations: Generation[] }>(`/shops/${shopId}/ai/bulk`, { product_ids, language, tone }),
  insights: (shopId: number) => get<Insights>(`/shops/${shopId}/ai/insights`),
  ask: (shopId: number, question: string) => post<{ answer: string; mode: string }>(`/shops/${shopId}/ai/ask`, { question }),
};

export interface CheckoutBody {
  customer_name: string; email: string; phone: string; address: string; city: string;
  shipping_method: string; payment_method: string; coupon_code?: string;
  idempotency_key: string;
  items: { product_id: number; variant_id?: number; quantity: number }[];
}

export const StoreApi = {
  shop: (slug: string) => get<Shop>(`/store/${slug}`),
  products: (slug: string, params: Record<string, unknown>) =>
    get<Paginated<Product>>(`/store/${slug}/products`, params),
  product: (slug: string, pslug: string) => get<Product>(`/store/${slug}/products/${pslug}`),
  reviews: (slug: string, pslug: string) => get<Review[]>(`/store/${slug}/products/${pslug}/reviews`),
  addReview: (slug: string, pslug: string, body: { name: string; email?: string; rating: number; comment: string }) =>
    post<Review>(`/store/${slug}/products/${pslug}/reviews`, body),
  validateCoupon: (slug: string, code: string, subtotal: number) =>
    post<{ valid: boolean; discount: number; message: string }>(`/store/${slug}/coupon/validate`, { code, subtotal }),
  checkout: (slug: string, body: CheckoutBody) => post<Order>(`/store/${slug}/checkout`, body),
  track: (slug: string, order_number: string, contact: string) =>
    get<Order>(`/store/${slug}/track`, { order_number, contact }),
};

export const AdminApi = {
  stats: () => get<AdminStats>('/admin/stats'),
  users: (search?: string) => get<User[]>('/admin/users', search ? { search } : undefined),
  updateUser: (id: number, is_active: boolean) => patch<User>(`/admin/users/${id}`, { is_active }),
  shops: (search?: string) => get<Shop[]>('/admin/shops', search ? { search } : undefined),
  updateShop: (id: number, is_active: boolean) => patch<Shop>(`/admin/shops/${id}`, { is_active }),
  activity: () => get<AuditEntry[]>('/admin/activity'),
};
