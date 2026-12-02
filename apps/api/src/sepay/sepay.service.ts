import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { CsvStorageService } from '../csv-storage/csv-storage.service';
import {
  EmailService,
  OrderNotificationItem,
  OrderNotificationPayload,
} from '../payments/email.service';

interface WebhookMutateResult {
  paid: boolean;
  order?: OrderNotificationPayload;
  items?: OrderNotificationItem[];
}

export interface SepayQrInfo {
  configured: boolean;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  paymentCode: string;
  qrUrl: string;
}

export interface SepayWebhookPayload {
  id?: number | string;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  code?: string;
  content?: string;
  transferType?: string;
  description?: string;
  transferAmount?: number;
  referenceCode?: string;
}

@Injectable()
export class SepayService {
  private readonly logger = new Logger(SepayService.name);

  constructor(
    private readonly csvStorage: CsvStorageService,
    private readonly emailService: EmailService
  ) {}

  buildQrInfo(amountVnd: number, paymentCode: string): SepayQrInfo {
    const bankCode = (process.env.SEPAY_BANK_CODE || '').trim();
    const accountNumber = (process.env.SEPAY_ACCOUNT_NUMBER || '').trim();
    const accountName = (process.env.SEPAY_ACCOUNT_NAME || '').trim();

    if (!bankCode || !accountNumber) {
      return {
        configured: false,
        bankCode: bankCode || 'Chưa cấu hình',
        accountNumber: accountNumber || 'Chưa cấu hình',
        accountName: accountName || 'Chưa cấu hình',
        amountVnd,
        paymentCode,
        qrUrl: '',
      };
    }

    const qrUrl = `https://qr.sepay.vn/img?acc=${encodeURIComponent(
      accountNumber
    )}&bank=${encodeURIComponent(bankCode)}&amount=${encodeURIComponent(
      String(amountVnd)
    )}&des=${encodeURIComponent(paymentCode)}`;

    return {
      configured: true,
      bankCode,
      accountNumber,
      accountName: accountName || 'MERRY & GATHER',
      amountVnd,
      paymentCode,
      qrUrl,
    };
  }

  async handleWebhook(authHeader: string, payload: SepayWebhookPayload) {
    const expectedSecret = (process.env.SEPAY_WEBHOOK_SECRET || '').trim();
    if (!expectedSecret) {
      throw new ServiceUnavailableException('Webhook secret chưa được cấu hình.');
    }

    if (authHeader !== `Apikey ${expectedSecret}`) {
      throw new UnauthorizedException('Unauthorized webhook.');
    }

    if (!payload || payload.transferType !== 'in') {
      return { success: true, ignored: true };
    }

    const sepayTxId = String(payload.id || '').trim();
    const transferAmount = Number(payload.transferAmount) || 0;
    const rawCode = String(payload.code || payload.content || '').toUpperCase();
    const referenceCode = String(payload.referenceCode || '').trim();

    const result = await this.csvStorage.mutate<WebhookMutateResult>((rows) => {
      if (
        sepayTxId &&
        rows.some((r) => r.record_type === 'payment' && r.sepay_transaction_id === sepayTxId)
      ) {
        return { rows, result: { paid: false } };
      }

      const orderRow = rows.find(
        (r) =>
          r.record_type === 'order' &&
          r.payment_code &&
          rawCode.includes(r.payment_code.toUpperCase())
      );

      if (!orderRow) {
        return { rows, result: { paid: false } };
      }

      const expectedAmount = Number(orderRow.total_vnd) || 0;
      if (orderRow.payment_status === 'PAID' || transferAmount < expectedAmount) {
        return { rows, result: { paid: false } };
      }

      const nowIso = new Date().toISOString();
      const nextRows = rows.map((r) => {
        if (r.record_type === 'order' && r.record_id === orderRow.record_id) {
          return {
            ...r,
            status: 'PAID',
            payment_status: 'PAID',
            sepay_transaction_id: sepayTxId,
            sepay_reference_code: referenceCode,
            paid_at: nowIso,
            updated_at: nowIso,
          };
        }
        if (r.record_type === 'payment' && r.parent_id === orderRow.record_id) {
          return {
            ...r,
            payment_status: 'PAID',
            sepay_transaction_id: sepayTxId,
            sepay_reference_code: referenceCode,
            paid_at: nowIso,
            updated_at: nowIso,
          };
        }
        return r;
      });

      const items = rows
        .filter((r) => r.record_type === 'order_item' && r.parent_id === orderRow.record_id)
        .map((r) => ({
          name: r.name,
          quantity: Number(r.quantity),
          priceVnd: Number(r.price_vnd),
        }));

      return {
        rows: nextRows,
        result: {
          paid: true,
          order: {
            orderId: orderRow.record_id,
            paymentCode: orderRow.payment_code,
            paymentMethod: orderRow.payment_method,
            paymentStatus: 'PAID',
            customerName: orderRow.customer_name,
            customerPhone: orderRow.customer_phone,
            customerEmail: orderRow.customer_email,
            shippingAddress: orderRow.shipping_address,
            shippingNote: orderRow.shipping_note,
            subtotalVnd: Number(orderRow.subtotal_vnd),
            shippingFeeVnd: Number(orderRow.shipping_fee_vnd),
            discountVnd: Number(orderRow.discount_vnd),
            totalVnd: expectedAmount,
          },
          items,
        },
      };
    });

    if (result.paid && result.order && result.items) {
      try {
        await this.emailService.sendOwnerOrderNotification(
          result.order,
          result.items,
          'SePay đã xác nhận nhận tiền tự động (PAID)'
        );
      } catch (err) {
        this.logger.error('Failed sending PAID webhook email', err instanceof Error ? err.message : String(err));
      }
    }

    return { success: true };
  }
}
