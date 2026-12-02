import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSV_HEADERS, parseCsv, stringifyCsv, validateStoreCsv } from '../../../scripts/lib/csv.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..', '..');

export function resolveDataFilePath() {
  const configured = process.env.DATA_FILE_PATH;
  if (!configured) {
    return path.join(rootDir, 'data', 'store_data_all_in_one.csv');
  }
  return path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured);
}

/**
 * Single-process serialized CSV storage service with atomic temp-file writes.
 */
class CsvStorageService {
  constructor() {
    this.writeChain = Promise.resolve();
  }

  get filePath() {
    return resolveDataFilePath();
  }

  async readAll() {
    const raw = await fs.readFile(this.filePath, 'utf8');
    const parsed = parseCsv(raw);
    const validation = validateStoreCsv(parsed);
    if (!validation.valid) {
      throw new Error(`Invalid CSV store: ${validation.errors.join('; ')}`);
    }
    return parsed.rows;
  }

  /**
   * Serializes mutating operations and writes atomically via temp file + fsync + rename.
   * @param {(rows: Record<string, string>[]) => Promise<{ rows: Record<string, string>[], result: any }> | { rows: Record<string, string>[], result: any }} mutator
   */
  mutate(mutator) {
    const task = this.writeChain.then(async () => {
      const targetPath = this.filePath;
      const dir = path.dirname(targetPath);
      const currentRows = await this.readAll();
      const { rows: nextRows, result } = await mutator(currentRows);

      const validation = validateStoreCsv({ headers: CSV_HEADERS, rows: nextRows });
      if (!validation.valid) {
        throw new Error(`Refusing to write invalid CSV state: ${validation.errors.join('; ')}`);
      }

      const content = stringifyCsv(nextRows, CSV_HEADERS);
      const tempPath = path.join(
        dir,
        `.store_data_tmp_${process.pid}_${Date.now()}_${Math.random().toString(16).slice(2)}.csv`
      );

      let handle = null;
      try {
        handle = await fs.open(tempPath, 'w');
        await handle.writeFile(content, 'utf8');
        await handle.sync();
        await handle.close();
        handle = null;
        await fs.rename(tempPath, targetPath);
      } catch (err) {
        if (handle) {
          try {
            await handle.close();
          } catch {
            // ignore close error on failure path
          }
        }
        try {
          await fs.unlink(tempPath);
        } catch {
          // ignore temp cleanup failure
        }
        throw err;
      }

      return result;
    });

    this.writeChain = task.catch(() => {});
    return task;
  }
}

export const csvStorage = new CsvStorageService();
