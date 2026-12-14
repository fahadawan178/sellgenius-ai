import { clsx, type ClassValue } from 'clsx';

export const cn = (...inputs: ClassValue[]) => clsx(inputs);

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:8000/api/v1';
export const API_ORIGIN = API_URL.replace(/\/api\/v1\/?$/, '');

/** Resolve image URLs: backend uploads come back as "/uploads/<file>". */
export function resolveUrl(url?: string | null): string {
  if (!url) return '';
  // Demo photos replaced the old SVG placeholders; map stored .svg paths to .jpg.
  if (/^\/demo\/(?!logo-)[\w-]+\.svg$/.test(url)) return url.replace(/\.svg$/, '.jpg');
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('/demo/') || url.startsWith('/favicon')) return url;
  if (url.startsWith('/')) return `${API_ORIGIN}${url}`;
  return url;
}

export function fmtMoney(n: number | null | undefined, currency = 'PKR'): string {
  const v = Number(n ?? 0);
  const symbol = currency === 'PKR' ? 'Rs ' : currency === 'USD' ? '$' : `${currency} `;
  return `${symbol}${v.toLocaleString('en-PK', { maximumFractionDigits: v % 1 === 0 ? 0 : 2 })}`;
}

export function fmtDate(s?: string | null): string {
  if (!s) return '—';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function fmtDateTime(s?: string | null): string {
  if (!s) return '—';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function errMsg(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const anyE = e as { response?: { data?: { detail?: unknown } }; message?: string };
  const detail = anyE?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0] as { msg?: string };
    if (first?.msg) return first.msg;
  }
  if (anyE?.message === 'Network Error') return 'Cannot reach the server. Is the backend running?';
  return anyE?.message || fallback;
}

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

export const titleCase = (s?: string | null) =>
  (s || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
