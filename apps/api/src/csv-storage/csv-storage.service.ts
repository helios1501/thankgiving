import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { resolveDataFilePath } from '../config/env';
import {
  CSV_HEADERS,
  CsvRow,
  parseCsv,
  stringifyCsv,
  validateStoreCsv,
} from './csv-codec';

@Injectable()
export class CsvStorageService implements OnModuleInit {
  private readonly logger = new Logger(CsvStorageService.name);
  private writeChain: Promise<unknown> = Promise.resolve();

  get filePath(): string {
    return resolveDataFilePath();
  }

  async onModuleInit(): Promise<void> {
    const rows = await this.readAll();
    this.logger.log(`CSV storage validated (${rows.length} rows).`);
  }

  async readAll(): Promise<CsvRow[]> {
    const raw = await fs.readFile(this.filePath, 'utf8');
    const parsed = parseCsv(raw);
    const validation = validateStoreCsv(parsed);
    if (!validation.valid) {
      throw new Error(`Invalid CSV store: ${validation.errors.join('; ')}`);
    }
    return parsed.rows;
  }

  /**
   * Serializes mutating operations in-process and persists atomically via temp file + fsync + rename.
   */
  mutate<T>(
    mutator: (rows: CsvRow[]) => Promise<{ rows: CsvRow[]; result: T }> | { rows: CsvRow[]; result: T }
  ): Promise<T> {
    const task = this.writeChain.then(async () => {
      const targetPath = this.filePath;
      const dir = path.dirname(targetPath);
      const currentRows = await this.readAll();
      const { rows: nextRows, result } = await mutator(currentRows);

      const validation = validateStoreCsv({
        headers: [...CSV_HEADERS],
        rows: nextRows,
      });
      if (!validation.valid) {
        throw new Error(`Refusing invalid CSV write: ${validation.errors.join('; ')}`);
      }

      const content = stringifyCsv(nextRows);
      const tempPath = path.join(
        dir,
        `.store_data_tmp_${process.pid}_${Date.now()}_${Math.random().toString(16).slice(2)}.csv`
      );

      let handle: fs.FileHandle | null = null;
      try {
        handle = await fs.open(tempPath, 'w');
        await handle.writeFile(content, 'utf8');
        await handle.sync();
        await handle.close();
        handle = null;
        await fs.rename(tempPath, targetPath);
      } catch (err) {
        this.logger.error('Failed atomic CSV write', err instanceof Error ? err.stack : String(err));
        if (handle) {
          try {
            await handle.close();
          } catch {
            // ignore close error
          }
        }
        try {
          await fs.unlink(tempPath);
        } catch {
          // ignore temp cleanup error
        }
        throw err;
      }

      return result;
    });

    this.writeChain = task.catch(() => undefined);
    return task;
  }
}
