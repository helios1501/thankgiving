import { Controller, Get, Module } from '@nestjs/common';
import { CsvStorageModule } from './csv-storage/csv-storage.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { ProductsModule } from './products/products.module';
import { SepayModule } from './sepay/sepay.module';

@Controller('api/v1')
class HealthController {
  @Get('health')
  health() {
    return { ok: true, service: 'merry-gather-api' };
  }
}

@Module({
  imports: [
    CsvStorageModule,
    ProductsModule,
    OrdersModule,
    PaymentsModule,
    SepayModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
