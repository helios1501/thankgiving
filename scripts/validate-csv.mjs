import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, validateStoreCsv } from './lib/csv.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const csvPath = process.env.DATA_FILE_PATH
  ? path.resolve(rootDir, process.env.DATA_FILE_PATH)
  : path.join(rootDir, 'data', 'store_data_all_in_one.csv');

async function main() {
  const raw = await fs.readFile(csvPath, 'utf8');
  const hasBom = raw.charCodeAt(0) === 0xfeff;
  const parsed = parseCsv(raw);
  const result = validateStoreCsv(parsed);

  if (!hasBom) {
    result.warnings.push('CSV file does not start with UTF-8 BOM (recommended for Vietnamese Excel compatibility).');
  }

  for (const warning of result.warnings) {
    console.warn(`[WARN] ${warning}`);
  }

  if (!result.valid) {
    for (const err of result.errors) {
      console.error(`[ERROR] ${err}`);
    }
    process.exitCode = 1;
    return;
  }

  const counts = parsed.rows.reduce((acc, row) => {
    acc[row.record_type] = (acc[row.record_type] || 0) + 1;
    return acc;
  }, {});

  console.log(`CSV validation passed (${parsed.rows.length} rows):`, counts);
}

main().catch((err) => {
  console.error('[FATAL] CSV validation failed:', err);
  process.exitCode = 1;
});
