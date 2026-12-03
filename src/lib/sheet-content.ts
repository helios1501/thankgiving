import { ensureRootEnvLoaded } from './env';

/**
 * Reads "Site Content" (key/value) and "Categories" from a Google Sheets tab.
 *
 * The published CSV endpoint is used (same as Sheet 1 / Sheet 2), so no Google
 * API credentials are required for reading — the sheet just needs to be
 * published to web as CSV.
 *
 * Expected layout (Sheet 3 by default), either as two separate tabs or one tab
 * per section:
 *
 *   Tab "Site Content"  ->  content_key | content_value
 *   Tab "Categories"    ->  slug | name | short_description | primary_image | sort_order
 *
 * Both can also live in a single tab where `content_key` rows carry a
 * `record_type` of `category` to be treated as a category.
 */

export interface SheetCategory {
  slug: string;
  name: string;
  short_description: string;
  primary_image: string;
  sort_order: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const globalCache = globalThis as unknown as {
  __mgSheetContentCache?: CacheEntry<{
    content: Record<string, string>;
    categories: SheetCategory[];
  }>;
};

function getCacheTtlMs(): number {
  const sec = Number(process.env.GOOGLE_SHEET_CACHE_SECONDS || 30);
  return Math.max(5, Number.isFinite(sec) ? sec : 30) * 1000;
}

function normalizeKey(header: string): string {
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

/** Minimal RFC-4180 CSV parser (handles quoted fields, embedded commas/newlines). */
function parseCsvTable(rawText: string): { headers: string[]; rows: Record<string, string>[] } {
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

  const headers = nonEmpty[0].map((h) => normalizeKey(h));
  const rows = nonEmpty.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    for (let i = 0; i < headers.length; i += 1) {
      if (headers[i]) obj[headers[i]] = (cols[i] ?? '').trim();
    }
    return obj;
  });

  return { headers, rows };
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== '') return row[k];
  }
  return '';
}

function getSheetCsvUrl(envKey: string, gidEnvKey: string, defaultGid: string): string {
  ensureRootEnvLoaded();
  const explicit = (process.env[envKey] || '').trim();
  if (explicit) return explicit;
  const sheetId = (process.env.GOOGLE_SHEET_ID || '').trim();
  if (!sheetId) return '';
  const gid = (process.env[gidEnvKey] || defaultGid).trim();
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/export?format=csv&gid=${encodeURIComponent(gid)}`;
}

async function fetchTabRows(
  envKey: string,
  gidEnvKey: string,
  defaultGid: string
): Promise<Record<string, string>[] | null> {
  const url = getSheetCsvUrl(envKey, gidEnvKey, defaultGid);
  if (!url) return null;

  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { rows } = parseCsvTable(await res.text());
    return rows;
  } catch (err) {
    console.warn(
      `[GOOGLE_SHEET_CONTENT_FALLBACK]`,
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}

/**
 * Fetches site content (key/value) and categories from Google Sheets.
 * Returns null when neither tab is configured or reachable.
 */
export async function fetchSiteContentAndCategories(): Promise<{
  content: Record<string, string>;
  categories: SheetCategory[];
} | null> {
  const now = Date.now();
  const cached = globalCache.__mgSheetContentCache;
  if (cached && cached.expiresAt > now) return cached.value;

  const [contentRows, categoryRows] = await Promise.all([
    fetchTabRows('GOOGLE_SHEET_CONTENT_CSV_URL', 'GOOGLE_SHEET_CONTENT_GID', ''),
    fetchTabRows('GOOGLE_SHEET_CATEGORIES_CSV_URL', 'GOOGLE_SHEET_CATEGORIES_GID', ''),
  ]);

  if (!contentRows && !categoryRows) return null;

  const content: Record<string, string> = {};
  const categories: SheetCategory[] = [];

  // --- Site Content tab: content_key | content_value ---
  for (const row of contentRows ?? []) {
    const key = pick(row, ['content_key', 'key', 'ten_key', 'name']);
    const value = pick(row, ['content_value', 'value', 'gia_tri', 'noi_dung']);
    if (key) content[key] = value;
  }

  // --- Categories tab: slug | name | ... ---
  for (const row of categoryRows ?? []) {
    const slug = pick(row, ['slug', 'duong_dan', 'id']);
    const name = pick(row, ['name', 'ten', 'ten_danh_muc', 'title']);
    if (!slug || !name) continue;
    categories.push({
      slug,
      name,
      short_description: pick(row, ['short_description', 'mo_ta_ngan', 'description']),
      primary_image: pick(row, ['primary_image', 'hinh_anh', 'image']),
      sort_order: Number(pick(row, ['sort_order', 'thu_tu'])) || 999,
    });
  }

  const result = { content, categories };
  globalCache.__mgSheetContentCache = {
    value: result,
    expiresAt: now + getCacheTtlMs(),
  };
  return result;
}

export function clearSiteContentCache(): void {
  delete globalCache.__mgSheetContentCache;
}
