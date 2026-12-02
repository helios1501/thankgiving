import { forwardRef, Module } from '@nestjs/common';
import { SepayModule } from '../sepay/sepay.module';
import { EmailService } from './email.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [forwardRef(() => SepayModule)],
  controllers: [PaymentsController],
  providers: [PaymentsService, EmailService],
  exports: [PaymentsService, EmailService],
})
export class PaymentsModule {}
