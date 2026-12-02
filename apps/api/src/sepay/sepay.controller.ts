import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RateLimitGuard } from '../common/rate-limit.guard';
import { SepayService, SepayWebhookPayload } from './sepay.service';

@Controller('api/v1/webhooks')
export class SepayController {
  constructor(private readonly sepayService: SepayService) {}

  @Post('sepay')
  @HttpCode(HttpStatus.OK)
  @UseGuards(new RateLimitGuard('sepay-webhook', 60, 60_000))
  async receiveWebhook(
    @Headers('authorization') authHeader = '',
    @Body() payload: SepayWebhookPayload
  ) {
    return this.sepayService.handleWebhook(authHeader, payload);
  }
}
