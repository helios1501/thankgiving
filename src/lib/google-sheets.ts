import { ensureRootEnvLoaded } from './env';
import type { PublicProduct } from './catalog';

export interface BankTransferConfig {
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  notifyEmail: string;
  source: 'google_sheet' | 'env' | 'unconfigured';
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const globalCache = globalThis as unknown as {
  __mgSheetProductsCache?: CacheEntry<PublicProduct[]>;
  __mgSheetBankCache?: CacheEntry<BankTransferConfig | null>;
};

function getCacheTtlMs(): number {
  const sec = Number(process.env.GOOGLE_SHEET_CACHE_SECONDS || 30);
  return Math.max(5, Number.isFinite(sec) ? sec : 30) * 1000;
}

function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function slugifyText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function parseGenericCsvTable(rawText: string): { headers: string[]; rows: Record<string, string>[] } {
  // Reuse RFC-4180 parser logic by parsing rows generically even when column count != 42
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  const nonEmpty = records.filter((cols) => cols.some((c) => c.trim() !== ''));
  if (nonEmpty.length === 0) return { headers: [], rows: [] };

  const headers = nonEmpty[0].map((h) => normalizeHeaderKey(h));
  const rows = nonEmpty.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    for (let i = 0; i < headers.length; i += 1) {
      if (headers[i]) obj[headers[i]] = (cols[i] ?? '').trim();
    }
    return obj;
  });

  return { headers, rows };
}

function parseIntDigits(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const digits = raw.replace(/[^\d]/g, '');
  return digits ? Number(digits) : fallback;
}

function parseBoolFlag(raw: string | undefined, fallback = false): boolean {
  if (!raw) return fallback;
  const v = raw.trim().toLowerCase();
  return v === 'true' || v === '1' || v === 'yes' || v === 'co' || v === 'x';
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== '') return row[k];
  }
  return '';
}

function getProductsSheetUrl(): string {
  ensureRootEnvLoaded();
  const explicit = (process.env.GOOGLE_SHEET_PRODUCTS_CSV_URL || '').trim();
  if (explicit) return explicit;
  const sheetId = (process.env.GOOGLE_SHEET_ID || '').trim();
  if (!sheetId) return '';
  const gid = (process.env.GOOGLE_SHEET_PRODUCTS_GID || '0').trim();
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/export?format=csv&gid=${encodeURIComponent(gid)}`;
}

function getBankSheetUrl(): string {
  ensureRootEnvLoaded();
  const explicit = (process.env.GOOGLE_SHEET_BANK_CSV_URL || '').trim();
  if (explicit) return explicit;
  const sheetId = (process.env.GOOGLE_SHEET_ID || '').trim();
  const gid = (process.env.GOOGLE_SHEET_BANK_GID || '').trim();
  if (!sheetId || !gid) return '';
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/export?format=csv&gid=${encodeURIComponent(gid)}`;
}

/**
 * Fetches Sheet 1 (Products) from Google Sheets CSV if configured.
 * Supports both English headers and Vietnamese headers.
 */
export async function fetchProductsFromGoogleSheet(): Promise<PublicProduct[] | null> {
  const url = getProductsSheetUrl();
  if (!url) return null;

  const now = Date.now();
  const cached = globalCache.__mgSheetProductsCache;
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const { rows } = parseGenericCsvTable(text);

    const products: PublicProduct[] = [];
    rows.forEach((row, idx) => {
      const name = pick(row, ['name', 'ten_san_pham', 'san_pham', 'title']);
      if (!name) return;

      const rawStatus = pick(row, ['status', 'trang_thai']).toLowerCase();
      if (rawStatus === 'inactive' || rawStatus === 'hidden' || rawStatus === 'ngung_ban' || rawStatus === 'an') {
        return;
      }

      const slug = pick(row, ['slug', 'duong_dan']) || slugifyText(name);
      const category = pick(row, ['category', 'danh_muc']) || 'Quà tặng';
      const primaryImage =
        pick(row, ['primary_image', 'hinh_anh', 'anh_chinh', 'image']) ||
        '/assets/images/placeholders/product-evergreen-wreath.jpg';
      const galleryRaw = pick(row, ['gallery_images', 'anh_phu', 'gallery']);
      const gallery = galleryRaw
        ? galleryRaw.split(/[|,]/).map((s) => s.trim()).filter(Boolean)
        : [primaryImage];

      const priceVnd = parseIntDigits(pick(row, ['price_vnd', 'gia', 'gia_ban', 'price']), 0);
      if (priceVnd <= 0) return;

      products.push({
        record_id: pick(row, ['record_id', 'id', 'ma_sp']) || `sheet-prod-${idx + 1}`,
        slug,
        name,
        category,
        short_description: pick(row, ['short_description', 'mo_ta_ngan', 'tom_tat']) || name,
        description: pick(row, ['description', 'mo_ta', 'chi_tiet']) || pick(row, ['short_description', 'mo_ta_ngan']) || name,
        price_vnd: priceVnd,
        compare_at_price_vnd: parseIntDigits(pick(row, ['compare_at_price_vnd', 'gia_goc', 'compare_price']), 0),
        sku: pick(row, ['sku', 'ma_sku']) || `MG-${idx + 1}`,
        stock_quantity: parseIntDigits(pick(row, ['stock_quantity', 'ton_kho', 'so_luong', 'stock']), 10),
        is_featured: parseBoolFlag(pick(row, ['is_featured', 'noi_bat', 'featured']), idx < 4),
        is_new: parseBoolFlag(pick(row, ['is_new', 'moi']), false),
        is_bestseller: parseBoolFlag(pick(row, ['is_bestseller', 'ban_chay']), false),
        badge: pick(row, ['badge', 'nhan']),
        primary_image: primaryImage,
        gallery_images: gallery,
        sort_order: parseIntDigits(pick(row, ['sort_order', 'thu_tu']), idx + 1),
        variant_label: pick(row, ['variant_label', 'kich_thuoc', 'phan_loai', 'content_value']) || 'Tiêu chuẩn',
        seo_title: pick(row, ['seo_title']) || `${name} | Merry & Gather`,
        seo_description: pick(row, ['seo_description', 'mo_ta_ngan', 'short_description']) || name,
      });
    });

    products.sort((a, b) => a.sort_order - b.sort_order);
    globalCache.__mgSheetProductsCache = {
      value: products,
      expiresAt: now + getCacheTtlMs(),
    };
    return products;
  } catch (err) {
    console.warn('[GOOGLE_SHEET_PRODUCTS_FALLBACK]', err instanceof Error ? err.message : String(err));
    return globalCache.__mgSheetProductsCache?.value ?? null;
  }
}

/**
 * Fetches Sheet 2 (Bank / Transfer info) from Google Sheets CSV if configured.
 * Supports either horizontal table columns (ten_ngan_hang, stk, chu_tai_khoan)
 * or 2-column key/value format.
 */
export async function fetchBankFromGoogleSheet(): Promise<BankTransferConfig | null> {
  const url = getBankSheetUrl();
  if (!url) return null;

  const now = Date.now();
  const cached = globalCache.__mgSheetBankCache;
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const { headers, rows } = parseGenericCsvTable(text);
    if (rows.length === 0) return null;

    let bankName = '';
    let bankCode = '';
    let accountNumber = '';
    let accountName = '';
    let notifyEmail = '';

    // Case 1: Table header directly contains bank/account columns
    const first = rows[0];
    bankName = pick(first, ['ten_ngan_hang', 'ngan_hang', 'bank_name', 'bank']);
    bankCode = pick(first, ['ma_ngan_hang', 'bank_code']) || bankName;
    accountNumber = pick(first, ['stk', 'so_tai_khoan', 'account_number']);
    accountName = pick(first, ['chu_tai_khoan', 'ten_chu_tai_khoan', 'account_name']);
    notifyEmail = pick(first, ['email_nhan_don', 'email', 'notify_email']);

    // Case 2: Key-value 2-column sheet
    if (!accountNumber && headers.length >= 2) {
      const kCol = headers[0];
      const vCol = headers[1];
      for (const r of rows) {
        const k = normalizeHeaderKey(r[kCol] || '');
        const v = (r[vCol] || '').trim();
        if (!v) continue;
        if (k.includes('ten_ngan_hang') || k === 'ngan_hang' || k === 'bank_name') bankName = v;
        else if (k.includes('ma_ngan_hang') || k === 'bank_code') bankCode = v;
        else if (k === 'stk' || k.includes('so_tai_khoan') || k.includes('account_number')) accountNumber = v;
        else if (k.includes('chu_tai_khoan') || k.includes('account_name')) accountName = v;
        else if (k.includes('email')) notifyEmail = v;
      }
      if (!bankCode) bankCode = bankName;
    }

    const config: BankTransferConfig | null =
      bankCode && accountNumber
        ? {
            bankName: bankName || bankCode,
            bankCode,
            accountNumber,
            accountName: accountName || 'MERRY & GATHER',
            notifyEmail,
            source: 'google_sheet',
          }
        : null;

    globalCache.__mgSheetBankCache = {
      value: config,
      expiresAt: now + getCacheTtlMs(),
    };
    return config;
  } catch (err) {
    console.warn('[GOOGLE_SHEET_BANK_FALLBACK]', err instanceof Error ? err.message : String(err));
    return globalCache.__mgSheetBankCache?.value ?? null;
  }
}

export function clearGoogleSheetCache(): void {
  delete globalCache.__mgSheetProductsCache;
  delete globalCache.__mgSheetBankCache;
}
