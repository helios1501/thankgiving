export const CSV_HEADERS = [
  'record_type',
  'record_id',
  'parent_id',
  'status',
  'slug',
  'name',
  'category',
  'short_description',
  'description',
  'price_vnd',
  'compare_at_price_vnd',
  'sku',
  'quantity',
  'stock_quantity',
  'is_featured',
  'is_new',
  'is_bestseller',
  'badge',
  'primary_image',
  'gallery_images',
  'sort_order',
  'customer_name',
  'customer_phone',
  'customer_email',
  'shipping_address',
  'shipping_note',
  'subtotal_vnd',
  'shipping_fee_vnd',
  'discount_vnd',
  'total_vnd',
  'payment_method',
  'payment_status',
  'payment_code',
  'sepay_transaction_id',
  'sepay_reference_code',
  'paid_at',
  'content_key',
  'content_value',
  'seo_title',
  'seo_description',
  'created_at',
  'updated_at',
] as const;

export type CsvRow = Record<(typeof CSV_HEADERS)[number], string>;

const VALID_RECORD_TYPES = new Set([
  'product',
  'category',
  'site_content',
  'order',
  'order_item',
  'payment',
]);

const BOOLEAN_FIELDS = new Set(['is_featured', 'is_new', 'is_bestseller']);
const INTEGER_FIELDS = new Set([
  'price_vnd',
  'compare_at_price_vnd',
  'quantity',
  'stock_quantity',
  'sort_order',
  'subtotal_vnd',
  'shipping_fee_vnd',
  'discount_vnd',
  'total_vnd',
]);

export function createEmptyCsvRow(nowIso: string): CsvRow {
  const row = {} as CsvRow;
  for (const h of CSV_HEADERS) {
    row[h] = '';
  }
  row.created_at = nowIso;
  row.updated_at = nowIso;
  return row;
}

export function parseCsv(rawText: string): { headers: string[]; rows: CsvRow[] } {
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

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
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

  if (inQuotes) {
    throw new Error('Malformed CSV: unterminated quoted field.');
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  const nonEmpty = records.filter((cols) => !(cols.length === 1 && cols[0] === ''));
  if (nonEmpty.length === 0) {
    throw new Error('CSV file is empty.');
  }

  const headers = nonEmpty[0];
  const rows = nonEmpty.slice(1).map((cols, idx) => {
    if (cols.length !== headers.length) {
      throw new Error(
        `CSV row ${idx + 2} has ${cols.length} columns; expected ${headers.length}.`
      );
    }
    const obj = {} as CsvRow;
    for (let c = 0; c < headers.length; c += 1) {
      obj[headers[c] as keyof CsvRow] = cols[c];
    }
    return obj;
  });

  return { headers, rows };
}

export function stringifyCsv(rows: CsvRow[]): string {
  const escapeCell = (val: string | undefined): string => {
    const str = val ?? '';
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [CSV_HEADERS.map((h) => escapeCell(h)).join(',')];
  for (const row of rows) {
    lines.push(CSV_HEADERS.map((h) => escapeCell(row[h])).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function validateStoreCsv(parsed: { headers: string[]; rows: CsvRow[] }): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (parsed.headers.length !== CSV_HEADERS.length) {
    errors.push(
      `Header column count mismatch: got ${parsed.headers.length}, expected ${CSV_HEADERS.length}.`
    );
  } else {
    for (let i = 0; i < CSV_HEADERS.length; i += 1) {
      if (parsed.headers[i] !== CSV_HEADERS[i]) {
        errors.push(
          `Header column #${i + 1} mismatch: got "${parsed.headers[i]}", expected "${CSV_HEADERS[i]}".`
        );
      }
    }
  }

  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenKeys = new Set<string>();

  parsed.rows.forEach((row, idx) => {
    const lineNum = idx + 2;

    if (!VALID_RECORD_TYPES.has(row.record_type)) {
      errors.push(`Row ${lineNum}: invalid record_type "${row.record_type}".`);
    }

    if (!row.record_id) {
      errors.push(`Row ${lineNum}: missing record_id.`);
    } else if (seenIds.has(row.record_id)) {
      errors.push(`Row ${lineNum}: duplicate record_id "${row.record_id}".`);
    } else {
      seenIds.add(row.record_id);
    }

    for (const boolKey of BOOLEAN_FIELDS) {
      const val = row[boolKey as keyof CsvRow];
      if (val !== '' && val !== 'true' && val !== 'false') {
        errors.push(`Row ${lineNum}: ${boolKey} must be true/false or empty.`);
      }
    }

    for (const intKey of INTEGER_FIELDS) {
      const val = row[intKey as keyof CsvRow];
      if (val !== '' && !/^\d+$/.test(val)) {
        errors.push(`Row ${lineNum}: ${intKey} must be an integer without separators.`);
      }
    }

    for (const tsKey of ['created_at', 'updated_at', 'paid_at'] as const) {
      const val = row[tsKey];
      if (val !== '' && Number.isNaN(Date.parse(val))) {
        errors.push(`Row ${lineNum}: ${tsKey} is not a valid ISO 8601 timestamp.`);
      }
    }

    if (row.record_type === 'product') {
      if (!row.slug) {
        errors.push(`Row ${lineNum}: product missing slug.`);
      } else if (seenSlugs.has(row.slug)) {
        errors.push(`Row ${lineNum}: duplicate product slug "${row.slug}".`);
      } else {
        seenSlugs.add(row.slug);
      }
      if (!row.name) errors.push(`Row ${lineNum}: product missing name.`);
      if (!row.price_vnd) errors.push(`Row ${lineNum}: product missing price_vnd.`);
    }

    if (row.record_type === 'site_content') {
      if (!row.content_key) {
        errors.push(`Row ${lineNum}: site_content missing content_key.`);
      } else if (seenKeys.has(row.content_key)) {
        errors.push(`Row ${lineNum}: duplicate content_key "${row.content_key}".`);
      } else {
        seenKeys.add(row.content_key);
      }
    }
  });

  return { valid: errors.length === 0, errors };
}
