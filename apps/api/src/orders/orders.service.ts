import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import { createEmptyCsvRow, CsvRow } from '../csv-storage/csv-codec';
import { CsvStorageService } from '../csv-storage/csv-storage.service';
import { EmailService } from '../payments/email.service';
import { SepayService } from '../sepay/sepay.service';

export interface CreateOrderDto {
  items: { slug: string; quantity: number }[];
  email: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod?: 'COD' | 'SEPAY';
  giftWrap?: boolean;
  giftNote?: string;
  promoCode?: string;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly csvStorage: CsvStorageService,
    private readonly sepayService: SepayService,
    private readonly emailService: EmailService
  ) {}

  private generateOrderCodes() {
    const prefix =
      (process.env.ORDER_CODE_PREFIX || 'MG').replace(/[^A-Z0-9]/gi, '').toUpperCase() || 'MG';
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
    return {
      orderId: `${prefix}-${datePart}-${rand}`,
      paymentCode: `${prefix}${datePart.slice(2)}${rand}`,
    };
  }

  private validatePayload(payload: CreateOrderDto): void {
    if (!payload || typeof payload !== 'object') {
      throw new BadRequestException('Dữ liệu đặt hàng không hợp lệ.');
    }
    if (!Array.isArray(payload.items) || payload.items.length === 0) {
      throw new BadRequestException('Giỏ hàng đang trống.');
    }
    const email = String(payload.email || '').trim();
    const customerName = String(payload.customerName || '').trim();
    const customerPhone = String(payload.customerPhone || '').replace(/\s+/g, '');
    const shippingAddress = String(payload.shippingAddress || '').trim();
    const paymentMethod = String(payload.paymentMethod || 'SEPAY').toUpperCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Email không hợp lệ.');
    }
    if (customerName.length < 2) {
      throw new BadRequestException('Vui lòng nhập họ và tên người nhận.');
    }
    if (!/^(0|\+84)\d{9,10}$/.test(customerPhone)) {
      throw new BadRequestException('Số điện thoại không đúng định dạng Việt Nam.');
    }
    if (shippingAddress.length < 5) {
      throw new BadRequestException('Vui lòng nhập đầy đủ địa chỉ giao hàng.');
    }
    if (paymentMethod !== 'COD' && paymentMethod !== 'SEPAY') {
      throw new BadRequestException('Phương thức thanh toán không hợp lệ.');
    }
  }

  async createOrder(payload: CreateOrderDto) {
    this.validatePayload(payload);

    const created = await this.csvStorage.mutate((rows) => {
      const nowIso = new Date().toISOString();
      const contentMap: Record<string, string> = {};
      const productBySlug = new Map<string, CsvRow>();

      for (const row of rows) {
        if (row.record_type === 'site_content' && row.status === 'active') {
          contentMap[row.content_key] = row.content_value;
        } else if (row.record_type === 'product' && row.status === 'active') {
          productBySlug.set(row.slug, row);
        }
      }

      const freeThreshold = Number(contentMap.free_shipping_threshold_vnd || 800000);
      const standardFee = Number(contentMap.standard_shipping_fee_vnd || 30000);

      const requestedQtyBySlug = new Map<string, number>();
      for (const item of payload.items) {
        const slug = String(item?.slug || '').trim();
        const qty = Math.floor(Number(item?.quantity) || 0);
        if (!slug || qty <= 0) {
          throw new BadRequestException('Sản phẩm hoặc số lượng không hợp lệ.');
        }
        requestedQtyBySlug.set(slug, (requestedQtyBySlug.get(slug) || 0) + qty);
      }

      const resolvedItems: {
        slug: string;
        name: string;
        sku: string;
        quantity: number;
        priceVnd: number;
      }[] = [];
      let subtotalVnd = 0;

      for (const [slug, qty] of requestedQtyBySlug.entries()) {
        const productRow = productBySlug.get(slug);
        if (!productRow) {
          throw new BadRequestException(`Sản phẩm "${slug}" không tồn tại hoặc đã ngừng bán.`);
        }
        const stock = Number(productRow.stock_quantity) || 0;
        if (stock < qty) {
          throw new ConflictException(
            `Sản phẩm "${productRow.name}" chỉ còn ${stock} sản phẩm trong kho.`
          );
        }
        const priceVnd = Number(productRow.price_vnd);
        subtotalVnd += priceVnd * qty;
        resolvedItems.push({
          slug,
          name: productRow.name,
          sku: productRow.sku,
          quantity: qty,
          priceVnd,
        });
      }

      const promoCode = String(payload.promoCode || '').trim().toUpperCase();
      const discountVnd = promoCode === 'MERRY10' ? Math.round(subtotalVnd * 0.1) : 0;
      const shippingFeeVnd = subtotalVnd >= freeThreshold ? 0 : standardFee;
      const totalVnd = Math.max(0, subtotalVnd - discountVnd + shippingFeeVnd);

      const { orderId, paymentCode } = this.generateOrderCodes();
      const paymentMethod = String(payload.paymentMethod || 'SEPAY').toUpperCase();
      const initialPaymentStatus = paymentMethod === 'SEPAY' ? 'PENDING' : 'UNPAID';
      const initialOrderStatus = paymentMethod === 'SEPAY' ? 'PENDING_PAYMENT' : 'CONFIRMED';

      const giftWrap = Boolean(payload.giftWrap);
      const giftNote = String(payload.giftNote || '').trim().slice(0, 500);
      const shippingNote = giftWrap
        ? giftNote
          ? `[Gói quà & thiệp miễn phí] ${giftNote}`
          : '[Gói quà & thiệp miễn phí]'
        : giftNote;

      const nextRows = rows.map((r) => {
        if (r.record_type === 'product' && requestedQtyBySlug.has(r.slug)) {
          const nextStock = Math.max(
            0,
            (Number(r.stock_quantity) || 0) - (requestedQtyBySlug.get(r.slug) || 0)
          );
          return { ...r, stock_quantity: String(nextStock), updated_at: nowIso };
        }
        return r;
      });

      const orderRow: CsvRow = {
        ...createEmptyCsvRow(nowIso),
        record_type: 'order',
        record_id: orderId,
        status: initialOrderStatus,
        customer_name: String(payload.customerName).trim().slice(0, 120),
        customer_phone: String(payload.customerPhone).trim().slice(0, 30),
        customer_email: String(payload.email).trim().slice(0, 160),
        shipping_address: String(payload.shippingAddress).trim().slice(0, 300),
        shipping_note: shippingNote,
        subtotal_vnd: String(subtotalVnd),
        shipping_fee_vnd: String(shippingFeeVnd),
        discount_vnd: String(discountVnd),
        total_vnd: String(totalVnd),
        payment_method: paymentMethod,
        payment_status: initialPaymentStatus,
        payment_code: paymentCode,
      };
      nextRows.push(orderRow);

      resolvedItems.forEach((item, idx) => {
        nextRows.push({
          ...createEmptyCsvRow(nowIso),
          record_type: 'order_item',
          record_id: `${orderId}-ITEM-${idx + 1}`,
          parent_id: orderId,
          status: 'active',
          slug: item.slug,
          name: item.name,
          sku: item.sku,
          quantity: String(item.quantity),
          price_vnd: String(item.priceVnd),
        });
      });

      nextRows.push({
        ...createEmptyCsvRow(nowIso),
        record_type: 'payment',
        record_id: `PAY-${orderId}`,
        parent_id: orderId,
        status: 'active',
        total_vnd: String(totalVnd),
        payment_method: paymentMethod,
        payment_status: initialPaymentStatus,
        payment_code: paymentCode,
      });

      return {
        rows: nextRows,
        result: {
          order: {
            orderId,
            paymentCode,
            status: initialOrderStatus,
            paymentMethod,
            paymentStatus: initialPaymentStatus,
            customerName: orderRow.customer_name,
            customerPhone: orderRow.customer_phone,
            customerEmail: orderRow.customer_email,
            shippingAddress: orderRow.shipping_address,
            shippingNote,
            subtotalVnd,
            shippingFeeVnd,
            discountVnd,
            totalVnd,
          },
          items: resolvedItems,
        },
      };
    });

    let emailResult: unknown = { sent: false, skipped: true };
    if (created.order.paymentMethod === 'COD') {
      try {
        emailResult = await this.emailService.sendOwnerOrderNotification(
          created.order,
          created.items,
          'Đơn hàng COD mới'
        );
      } catch (err) {
        this.logger.error('Failed sending COD notification email', err instanceof Error ? err.message : String(err));
        emailResult = { sent: false, reason: 'Không thể gửi email lúc này.' };
      }
    }

    return {
      orderId: created.order.orderId,
      paymentCode: created.order.paymentCode,
      status: created.order.status,
      paymentMethod: created.order.paymentMethod,
      paymentStatus: created.order.paymentStatus,
      subtotalVnd: created.order.subtotalVnd,
      shippingFeeVnd: created.order.shippingFeeVnd,
      discountVnd: created.order.discountVnd,
      totalVnd: created.order.totalVnd,
      expiresMinutes: Number(process.env.PAYMENT_EXPIRES_MINUTES || 30),
      qr:
        created.order.paymentMethod === 'SEPAY'
          ? this.sepayService.buildQrInfo(created.order.totalVnd, created.order.paymentCode)
          : null,
      email: emailResult,
    };
  }

  async confirmCustomerTransfer(orderId: string) {
    const updated = await this.csvStorage.mutate((rows) => {
      const nowIso = new Date().toISOString();
      const orderRow = rows.find((r) => r.record_type === 'order' && r.record_id === orderId);
      if (!orderRow) {
        throw new NotFoundException('Không tìm thấy đơn hàng.');
      }

      const items = rows
        .filter((r) => r.record_type === 'order_item' && r.parent_id === orderId)
        .map((r) => ({
          name: r.name,
          quantity: Number(r.quantity),
          priceVnd: Number(r.price_vnd),
        }));

      const nextPaymentStatus =
        orderRow.payment_status === 'PAID' ? 'PAID' : 'CUSTOMER_CONFIRMED';
      const nextOrderStatus =
        orderRow.payment_status === 'PAID' ? orderRow.status : 'AWAITING_VERIFICATION';

      const nextRows = rows.map((r) => {
        if (r.record_type === 'order' && r.record_id === orderId) {
          return {
            ...r,
            status: nextOrderStatus,
            payment_status: nextPaymentStatus,
            updated_at: nowIso,
          };
        }
        if (r.record_type === 'payment' && r.parent_id === orderId) {
          return {
            ...r,
            payment_status: nextPaymentStatus,
            updated_at: nowIso,
          };
        }
        return r;
      });

      return {
        rows: nextRows,
        result: {
          order: {
            orderId: orderRow.record_id,
            paymentCode: orderRow.payment_code,
            status: nextOrderStatus,
            paymentMethod: orderRow.payment_method,
            paymentStatus: nextPaymentStatus,
            customerName: orderRow.customer_name,
            customerPhone: orderRow.customer_phone,
            customerEmail: orderRow.customer_email,
            shippingAddress: orderRow.shipping_address,
            shippingNote: orderRow.shipping_note,
            subtotalVnd: Number(orderRow.subtotal_vnd),
            shippingFeeVnd: Number(orderRow.shipping_fee_vnd),
            discountVnd: Number(orderRow.discount_vnd),
            totalVnd: Number(orderRow.total_vnd),
          },
          items,
        },
      };
    });

    let emailResult: unknown = { sent: false };
    try {
      emailResult = await this.emailService.sendOwnerOrderNotification(
        updated.order,
        updated.items,
        'Khách đã bấm "Đã chuyển tiền" — vui lòng kiểm tra tài khoản'
      );
    } catch (err) {
      this.logger.error('Failed sending transfer confirmation email', err instanceof Error ? err.message : String(err));
      emailResult = {
        sent: false,
        reason: 'Ghi nhận đơn thành công nhưng gửi email thông báo thất bại.',
      };
    }

    return {
      orderId: updated.order.orderId,
      paymentCode: updated.order.paymentCode,
      status: updated.order.status,
      paymentStatus: updated.order.paymentStatus,
      totalVnd: updated.order.totalVnd,
      email: emailResult,
    };
  }

  async getOrderSummary(orderId: string) {
    const rows = await this.csvStorage.readAll();
    const orderRow = rows.find((r) => r.record_type === 'order' && r.record_id === orderId);
    if (!orderRow) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    const items = rows
      .filter((r) => r.record_type === 'order_item' && r.parent_id === orderId)
      .map((r) => ({
        slug: r.slug,
        name: r.name,
        quantity: Number(r.quantity),
        priceVnd: Number(r.price_vnd),
      }));

    return {
      orderId: orderRow.record_id,
      status: orderRow.status,
      paymentMethod: orderRow.payment_method,
      paymentStatus: orderRow.payment_status,
      paymentCode: orderRow.payment_code,
      subtotalVnd: Number(orderRow.subtotal_vnd),
      shippingFeeVnd: Number(orderRow.shipping_fee_vnd),
      discountVnd: Number(orderRow.discount_vnd),
      totalVnd: Number(orderRow.total_vnd),
      createdAt: orderRow.created_at,
      items,
    };
  }

  async getPaymentStatus(orderId: string) {
    const rows = await this.csvStorage.readAll();
    const orderRow = rows.find((r) => r.record_type === 'order' && r.record_id === orderId);
    if (!orderRow) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    const totalVnd = Number(orderRow.total_vnd);
    return {
      orderId: orderRow.record_id,
      paymentCode: orderRow.payment_code,
      status: orderRow.status,
      paymentMethod: orderRow.payment_method,
      paymentStatus: orderRow.payment_status,
      totalVnd,
      paidAt: orderRow.paid_at || null,
      qr:
        orderRow.payment_method === 'SEPAY'
          ? this.sepayService.buildQrInfo(totalVnd, orderRow.payment_code)
          : null,
    };
  }
}
