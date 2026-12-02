import { Global, Module } from '@nestjs/common';
import { CsvStorageService } from './csv-storage.service';

@Global()
@Module({
  providers: [CsvStorageService],
  exports: [CsvStorageService],
})
export class CsvStorageModule {}
