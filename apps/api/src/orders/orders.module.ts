import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { SepayModule } from '../sepay/sepay.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [SepayModule, PaymentsModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
