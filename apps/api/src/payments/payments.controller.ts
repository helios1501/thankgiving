import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { PaymentsService } from './payments.service';

@Controller('api/v1/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post(':orderId/create')
  @HttpCode(HttpStatus.OK)
  async create(@Param('orderId') orderId: string) {
    return this.paymentsService.createPaymentInstructions(orderId);
  }
}
