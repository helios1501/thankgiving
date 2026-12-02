/**
 * Shared RFC-4180 compliant CSV parser, stringifier, and validator
 * for Merry & Gather single-CSV storage (store_data_all_in_one.csv).
 */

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
];

export const VALID_RECORD_TYPES = new Set([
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

/**
 * Parse RFC-4180 CSV text (supporting UTF-8 BOM, CRLF/LF, quoted fields, escaped quotes, newlines).
 * Never uses naive split(',').
 * @param {string} rawText
 * @returns {{ headers: string[], rows: Record<string, string>[] }}
 */
export function parseCsv(rawText) {
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  const records = [];
  let row = [];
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

  const nonEmptyRecords = records.filter(
    (cols) => !(cols.length === 1 && cols[0] === '')
  );

  if (nonEmptyRecords.length === 0) {
    throw new Error('CSV file is empty.');
  }

  const headers = nonEmptyRecords[0];
  const rows = nonEmptyRecords.slice(1).map((cols, index) => {
    if (cols.length !== headers.length) {
      throw new Error(
        `CSV row ${index + 2} has ${cols.length} columns; expected ${headers.length}.`
      );
    }
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      obj[headers[c]] = cols[c];
    }
    return obj;
  });

  return { headers, rows };
}

/**
 * Escape and serialize rows into RFC-4180 CSV with UTF-8 BOM.
 * @param {Record<string, unknown>[]} rows
 * @param {string[]} headers
 * @returns {string}
 */
export function stringifyCsv(rows, headers = CSV_HEADERS) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCell(row[h] ?? '')).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/**
 * Validate parsed CSV headers and rows against project.md rules.
 * @param {{ headers: string[], rows: Record<string, string>[] }} parsed
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateStoreCsv({ headers, rows }) {
  const errors = [];
  const warnings = [];

  if (headers.length !== CSV_HEADERS.length) {
    errors.push(
      `Header column count mismatch: got ${headers.length}, expected ${CSV_HEADERS.length}.`
    );
  } else {
    for (let i = 0; i < CSV_HEADERS.length; i += 1) {
      if (headers[i] !== CSV_HEADERS[i]) {
        errors.push(
          `Header column #${i + 1} mismatch: got "${headers[i]}", expected "${CSV_HEADERS[i]}".`
        );
      }
    }
  }

  const seenRecordIds = new Set();
  const seenProductSlugs = new Set();
  const seenContentKeys = new Set();

  rows.forEach((row, idx) => {
    const lineNum = idx + 2;

    if (!VALID_RECORD_TYPES.has(row.record_type)) {
      errors.push(`Row ${lineNum}: invalid record_type "${row.record_type}".`);
    }

    if (!row.record_id) {
      errors.push(`Row ${lineNum}: missing record_id.`);
    } else if (seenRecordIds.has(row.record_id)) {
      errors.push(`Row ${lineNum}: duplicate record_id "${row.record_id}".`);
    } else {
      seenRecordIds.add(row.record_id);
    }

    for (const boolKey of BOOLEAN_FIELDS) {
      const v = row[boolKey];
      if (v !== '' && v !== 'true' && v !== 'false') {
        errors.push(`Row ${lineNum}: ${boolKey} must be true/false or empty, got "${v}".`);
      }
    }

    for (const intKey of INTEGER_FIELDS) {
      const v = row[intKey];
      if (v !== '' && !/^\d+$/.test(v)) {
        errors.push(`Row ${lineNum}: ${intKey} must be a non-negative integer without separators, got "${v}".`);
      }
    }

    for (const tsKey of ['created_at', 'updated_at', 'paid_at']) {
      const v = row[tsKey];
      if (v !== '' && Number.isNaN(Date.parse(v))) {
        errors.push(`Row ${lineNum}: ${tsKey} is not a valid ISO 8601 timestamp ("${v}").`);
      }
    }

    if (row.record_type === 'product') {
      if (!row.slug) {
        errors.push(`Row ${lineNum}: product missing slug.`);
      } else if (seenProductSlugs.has(row.slug)) {
        errors.push(`Row ${lineNum}: duplicate product slug "${row.slug}".`);
      } else {
        seenProductSlugs.add(row.slug);
      }
      if (!row.name) errors.push(`Row ${lineNum}: product missing name.`);
      if (!row.price_vnd) errors.push(`Row ${lineNum}: product missing price_vnd.`);
      if (!row.primary_image) warnings.push(`Row ${lineNum}: product "${row.slug}" has no primary_image.`);
    }

    if (row.record_type === 'site_content') {
      if (!row.content_key) {
        errors.push(`Row ${lineNum}: site_content missing content_key.`);
      } else if (seenContentKeys.has(row.content_key)) {
        errors.push(`Row ${lineNum}: duplicate content_key "${row.content_key}".`);
      } else {
        seenContentKeys.add(row.content_key);
      }
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
