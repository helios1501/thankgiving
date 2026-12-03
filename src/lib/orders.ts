import * as crypto from 'node:crypto';
import { getPublicStoreCatalog } from './catalog';
import { sendOwnerOrderNotification } from './email';
import { ensureRootEnvLoaded } from './env';
import { putOrder, patchOrder, getOrder, type OrderRecord } from './order-memory';
import { buildSepayQrInfo } from './sepay';

export interface CreateOrderInput {
  items: { slug: string; quantity: number }[];
  email: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod?: 'SEPAY';
  giftWrap?: boolean;
  giftNote?: string;
  promoCode?: string;
}

export class HttpServiceError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
  }
}

function generateOrderCodes() {
  ensureRootEnvLoaded();
  const prefix =
    (process.env.ORDER_CODE_PREFIX || 'MG').replace(/[^A-Z0-9]/gi, '').toUpperCase() || 'MG';
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return {
    orderId: `${prefix}-${datePart}-${rand}`,
    paymentCode: `${prefix}${datePart.slice(2)}${rand}`,
  };
}

function validateOrderInput(payload: CreateOrderInput): void {
  if (!payload || typeof payload !== 'object') {
    throw new HttpServiceError(400, 'Dữ liệu đặt hàng không hợp lệ.');
  }
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new HttpServiceError(400, 'Giỏ hàng đang trống.');
  }
  const email = String(payload.email || '').trim();
  const customerName = String(payload.customerName || '').trim();
  const customerPhone = String(payload.customerPhone || '').replace(/\s+/g, '');
  const shippingAddress = String(payload.shippingAddress || '').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpServiceError(400, 'Email không hợp lệ.');
  }
  if (customerName.length < 2) {
    throw new HttpServiceError(400, 'Vui lòng nhập họ và tên người nhận.');
  }
  if (!/^(0|\+84)\d{9,10}$/.test(customerPhone)) {
    throw new HttpServiceError(400, 'Số điện thoại không đúng định dạng Việt Nam.');
  }
  if (shippingAddress.length < 5) {
    throw new HttpServiceError(400, 'Vui lòng nhập đầy đủ địa chỉ giao hàng.');
  }
}

/**
 * Creates an order, keeps it in memory and emails the details to the shop owner.
 *
 * Nothing is written to disk or to Google Sheets — the Google Sheet is
 * read-only and only supplies the product catalog and bank details.
 */
export async function createOrderRecord(payload: CreateOrderInput) {
  validateOrderInput(payload);

  const catalog = await getPublicStoreCatalog();
  const productMap = new Map(catalog.products.map((p) => [p.slug, p]));

  const freeThreshold = Number(catalog.content.free_shipping_threshold_vnd || 800000);
  const standardFee = Number(catalog.content.standard_shipping_fee_vnd || 30000);

  const requestedQtyBySlug = new Map<string, number>();
  for (const item of payload.items) {
    const slug = String(item?.slug || '').trim();
    const qty = Math.floor(Number(item?.quantity) || 0);
    if (!slug || qty <= 0) {
      throw new HttpServiceError(400, 'Sản phẩm hoặc số lượng không hợp lệ.');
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
    const product = productMap.get(slug);
    if (!product) {
      throw new HttpServiceError(400, `Sản phẩm "${slug}" không tồn tại hoặc đã ngừng bán.`);
    }
    if (product.stock_quantity < qty) {
      throw new HttpServiceError(
        409,
        `Sản phẩm "${product.name}" chỉ còn ${product.stock_quantity} sản phẩm trong kho.`
      );
    }
    subtotalVnd += product.price_vnd * qty;
    resolvedItems.push({
      slug,
      name: product.name,
      sku: product.sku,
      quantity: qty,
      priceVnd: product.price_vnd,
    });
  }

  const promoCode = String(payload.promoCode || '').trim().toUpperCase();
  const discountVnd = promoCode === 'MERRY10' ? Math.round(subtotalVnd * 0.1) : 0;
  const shippingFeeVnd = subtotalVnd >= freeThreshold ? 0 : standardFee;
  const totalVnd = Math.max(0, subtotalVnd - discountVnd + shippingFeeVnd);

  const { orderId, paymentCode } = generateOrderCodes();
  const paymentMethod = 'SEPAY';
  const nowIso = new Date().toISOString();

  const giftWrap = Boolean(payload.giftWrap);
  const giftNote = String(payload.giftNote || '').trim().slice(0, 500);
  const shippingNote = giftWrap
    ? giftNote
      ? `[Gói quà & thiệp miễn phí] ${giftNote}`
      : '[Gói quà & thiệp miễn phí]'
    : giftNote;

  const order: OrderRecord = {
    orderId,
    paymentCode,
    status: 'PENDING_PAYMENT',
    paymentMethod,
    paymentStatus: 'PENDING',
    customerName: String(payload.customerName).trim(),
    customerPhone: String(payload.customerPhone).trim(),
    customerEmail: String(payload.email).trim(),
    shippingAddress: String(payload.shippingAddress).trim(),
    shippingNote,
    subtotalVnd,
    shippingFeeVnd,
    discountVnd,
    totalVnd,
    paidAt: null,
    items: resolvedItems.map((item) => ({
      slug: item.slug,
      name: item.name,
      sku: item.sku,
      quantity: item.quantity,
      priceVnd: item.priceVnd,
      lineTotalVnd: item.priceVnd * item.quantity,
    })),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  putOrder(order);

  // Notify the shop owner by email — this is the only place the order is sent.
  let emailResult: { sent: boolean; provider?: string; recipient?: string; reason?: string } = {
    sent: false,
    reason: 'Chưa cấu hình SMTP/Resend trong .env.',
  };
  try {
    emailResult = await sendOwnerOrderNotification(
      order,
      order.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        priceVnd: i.priceVnd,
      })),
      'Đơn hàng mới',
      undefined
    );
  } catch (err) {
    console.error(
      '[ORDER_EMAIL_ERROR]',
      err instanceof Error ? err.message : String(err)
    );
    emailResult = {
      sent: false,
      reason: 'Không thể gửi email lúc này. Vui lòng thử lại.',
    };
  }

  return {
    orderId: order.orderId,
    paymentCode: order.paymentCode,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    subtotalVnd: order.subtotalVnd,
    shippingFeeVnd: order.shippingFeeVnd,
    discountVnd: order.discountVnd,
    totalVnd: order.totalVnd,
    expiresMinutes: Number(process.env.PAYMENT_EXPIRES_MINUTES || 30),
    qr: await buildSepayQrInfo(order.totalVnd, order.paymentCode),
    email: emailResult,
  };
}

/**
 * Called when the customer clicks "Đã chuyển tiền".
 * Marks the order as customer-confirmed and emails the shop owner.
 */
export async function confirmCustomerTransferRecord(orderId: string) {
  const existing = getOrder(orderId);
  if (!existing) {
    throw new HttpServiceError(404, 'Không tìm thấy đơn hàng.');
  }

  const nextPaymentStatus =
    existing.paymentStatus === 'PAID' ? 'PAID' : 'CUSTOMER_CONFIRMED';
  const nextOrderStatus =
    existing.paymentStatus === 'PAID' ? existing.status : 'AWAITING_VERIFICATION';

  const updated = patchOrder(orderId, {
    paymentStatus: nextPaymentStatus,
    status: nextOrderStatus,
  });
  if (!updated) {
    throw new HttpServiceError(404, 'Không tìm thấy đơn hàng.');
  }

  let emailResult: { sent: boolean; provider?: string; recipient?: string; reason?: string } = {
    sent: false,
  };
  try {
    emailResult = await sendOwnerOrderNotification(
      updated,
      updated.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        priceVnd: i.priceVnd,
      })),
      'Khách đã bấm "Đã chuyển tiền" — vui lòng kiểm tra tài khoản',
      undefined
    );
  } catch (err) {
    console.error(
      '[TRANSFER_EMAIL_ERROR]',
      err instanceof Error ? err.message : String(err)
    );
    emailResult = {
      sent: false,
      reason: 'Ghi nhận đơn thành công nhưng gửi email thông báo thất bại.',
    };
  }

  return {
    orderId: updated.orderId,
    paymentCode: updated.paymentCode,
    status: updated.status,
    paymentStatus: updated.paymentStatus,
    totalVnd: updated.totalVnd,
    email: emailResult,
  };
}

export async function getOrderSummaryRecord(orderId: string) {
  const order = getOrder(orderId);
  if (!order) {
    throw new HttpServiceError(404, 'Không tìm thấy đơn hàng.');
  }

  return {
    orderId: order.orderId,
    paymentCode: order.paymentCode,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    shippingAddress: order.shippingAddress,
    shippingNote: order.shippingNote,
    subtotalVnd: order.subtotalVnd,
    shippingFeeVnd: order.shippingFeeVnd,
    discountVnd: order.discountVnd,
    totalVnd: order.totalVnd,
    paidAt: order.paidAt,
    items: order.items,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export async function getOrderPaymentStatusRecord(orderId: string) {
  const order = getOrder(orderId);
  if (!order) {
    throw new HttpServiceError(404, 'Không tìm thấy đơn hàng.');
  }

  return {
    orderId: order.orderId,
    paymentCode: order.paymentCode,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalVnd: order.totalVnd,
    paidAt: order.paidAt,
    qr: await buildSepayQrInfo(order.totalVnd, order.paymentCode),
  };
}
