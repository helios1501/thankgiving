import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RateLimitGuard } from '../common/rate-limit.guard';
import { CreateOrderDto, OrdersService } from './orders.service';

@Controller('api/v1/orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(new RateLimitGuard('create-order', 20, 60_000))
  async create(@Body() payload: CreateOrderDto) {
    return this.ordersService.createOrder(payload);
  }

  @Get(':orderId')
  async getOne(@Param('orderId') orderId: string) {
    return this.ordersService.getOrderSummary(orderId);
  }

  @Get(':orderId/payment-status')
  async getPaymentStatus(@Param('orderId') orderId: string) {
    return this.ordersService.getPaymentStatus(orderId);
  }

  @Post(':orderId/confirm-transfer')
  @HttpCode(HttpStatus.OK)
  async confirmTransfer(@Param('orderId') orderId: string) {
    return this.ordersService.confirmCustomerTransfer(orderId);
  }
}
