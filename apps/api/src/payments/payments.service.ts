import { Injectable, NotFoundException } from '@nestjs/common';
import { CsvStorageService } from '../csv-storage/csv-storage.service';
import { SepayService } from '../sepay/sepay.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly csvStorage: CsvStorageService,
    private readonly sepayService: SepayService
  ) {}

  async createPaymentInstructions(orderId: string) {
    const rows = await this.csvStorage.readAll();
    const orderRow = rows.find((r) => r.record_type === 'order' && r.record_id === orderId);
    if (!orderRow) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    const totalVnd = Number(orderRow.total_vnd);
    return {
      orderId: orderRow.record_id,
      paymentCode: orderRow.payment_code,
      paymentMethod: orderRow.payment_method,
      paymentStatus: orderRow.payment_status,
      totalVnd,
      qr:
        orderRow.payment_method === 'SEPAY'
          ? this.sepayService.buildQrInfo(totalVnd, orderRow.payment_code)
          : null,
    };
  }
}
