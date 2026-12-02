import crypto from 'node:crypto';
import { CSV_HEADERS } from '../../../scripts/lib/csv.mjs';
import { csvStorage } from './csv-storage.mjs';
import { sendOwnerOrderNotification } from './email.mjs';

function makeEmptyRow(nowIso) {
  const row = {};
  for (const h of CSV_HEADERS) row[h] = '';
  row.created_at = nowIso;
  row.updated_at = nowIso;
  return row;
}

function generateOrderCodes() {
  const prefix = (process.env.ORDER_CODE_PREFIX || 'MG').replace(/[^A-Z0-9]/gi, '').toUpperCase() || 'MG';
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  const orderId = `${prefix}-${datePart}-${rand}`;
  const paymentCode = `${prefix}${datePart.slice(2)}${rand}`;
  return { orderId, paymentCode };
}

export function buildSepayQrInfo({ amountVnd, paymentCode }) {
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

  const qrUrl = `https://qr.sepay.vn/img?acc=${encodeURIComponent(accountNumber)}&bank=${encodeURIComponent(
    bankCode
  )}&amount=${encodeURIComponent(String(amountVnd))}&des=${encodeURIComponent(paymentCode)}`;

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

function validateOrderPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return 'Dữ liệu đặt hàng không hợp lệ.';
  }
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    return 'Giỏ hàng đang trống.';
  }
  const email = String(payload.email || '').trim();
  const customerName = String(payload.customerName || '').trim();
  const customerPhone = String(payload.customerPhone || '').replace(/\s+/g, '');
  const shippingAddress = String(payload.shippingAddress || '').trim();
  const paymentMethod = String(payload.paymentMethod || 'SEPAY').toUpperCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Email không hợp lệ.';
  }
  if (customerName.length < 2) {
    return 'Vui lòng nhập họ và tên người nhận.';
  }
  if (!/^(0|\+84)\d{9,10}$/.test(customerPhone)) {
    return 'Số điện thoại không đúng định dạng Việt Nam.';
  }
  if (shippingAddress.length < 5) {
    return 'Vui lòng nhập đầy đủ địa chỉ giao hàng.';
  }
  if (paymentMethod !== 'COD' && paymentMethod !== 'SEPAY') {
    return 'Phương thức thanh toán không hợp lệ.';
  }
  return null;
}

export async function getPublicProducts() {
  const rows = await csvStorage.readAll();
  return rows
    .filter((r) => r.record_type === 'product' && r.status === 'active')
    .map((r) => ({
      record_id: r.record_id,
      slug: r.slug,
      name: r.name,
      category: r.category,
      price_vnd: Number(r.price_vnd),
      stock_quantity: Number(r.stock_quantity) || 0,
      primary_image: r.primary_image,
    }));
}

export async function createOrder(payload) {
  const validationError = validateOrderPayload(payload);
  if (validationError) {
    const err = new Error(validationError);
    err.statusCode = 400;
    throw err;
  }

  const created = await csvStorage.mutate(async (rows) => {
    const nowIso = new Date().toISOString();
    const contentMap = {};
    const productBySlug = new Map();

    for (const row of rows) {
      if (row.record_type === 'site_content' && row.status === 'active') {
        contentMap[row.content_key] = row.content_value;
      } else if (row.record_type === 'product' && row.status === 'active') {
        productBySlug.set(row.slug, row);
      }
    }

    const freeThreshold = Number(contentMap.free_shipping_threshold_vnd || 800000);
    const standardFee = Number(contentMap.standard_shipping_fee_vnd || 30000);

    // Merge duplicate slugs in payload and validate against authoritative CSV stock/prices
    const requestedQtyBySlug = new Map();
    for (const item of payload.items) {
      const slug = String(item?.slug || '').trim();
      const qty = Math.floor(Number(item?.quantity) || 0);
      if (!slug || qty <= 0) {
        const err = new Error('Sản phẩm hoặc số lượng không hợp lệ.');
        err.statusCode = 400;
        throw err;
      }
      requestedQtyBySlug.set(slug, (requestedQtyBySlug.get(slug) || 0) + qty);
    }

    const resolvedItems = [];
    let subtotalVnd = 0;

    for (const [slug, qty] of requestedQtyBySlug.entries()) {
      const productRow = productBySlug.get(slug);
      if (!productRow) {
        const err = new Error(`Sản phẩm "${slug}" hiện không tồn tại hoặc đã ngừng bán.`);
        err.statusCode = 400;
        throw err;
      }
      const stock = Number(productRow.stock_quantity) || 0;
      if (stock < qty) {
        const err = new Error(
          `Sản phẩm "${productRow.name}" chỉ còn ${stock} sản phẩm trong kho.`
        );
        err.statusCode = 409;
        throw err;
      }
      const priceVnd = Number(productRow.price_vnd);
      subtotalVnd += priceVnd * qty;
      resolvedItems.push({
        productRow,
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

    const { orderId, paymentCode } = generateOrderCodes();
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

    // Update product stock quantities atomically in the same CSV mutation
    const nextRows = rows.map((r) => {
      if (r.record_type === 'product' && requestedQtyBySlug.has(r.slug)) {
        const nextStock = Math.max(0, (Number(r.stock_quantity) || 0) - requestedQtyBySlug.get(r.slug));
        return { ...r, stock_quantity: String(nextStock), updated_at: nowIso };
      }
      return r;
    });

    const orderRow = {
      ...makeEmptyRow(nowIso),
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

    resolvedItems.forEach((item, index) => {
      nextRows.push({
        ...makeEmptyRow(nowIso),
        record_type: 'order_item',
        record_id: `${orderId}-ITEM-${index + 1}`,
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
      ...makeEmptyRow(nowIso),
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
          createdAt: nowIso,
        },
        items: resolvedItems,
      },
    };
  });

  let emailResult = { sent: false, skipped: true };
  if (created.order.paymentMethod === 'COD') {
    try {
      emailResult = await sendOwnerOrderNotification(
        created.order,
        created.items,
        'Đơn hàng COD mới'
      );
    } catch (err) {
      console.error('[EMAIL_ERROR]', err.message);
      emailResult = { sent: false, error: 'Không thể gửi email lúc này' };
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
    qr: created.order.paymentMethod === 'SEPAY' ? buildSepayQrInfo({
      amountVnd: created.order.totalVnd,
      paymentCode: created.order.paymentCode,
    }) : null,
    email: emailResult,
  };
}

/**
 * Customer clicks "Đã chuyển tiền" after scanning QR.
 * Marks payment as CUSTOMER_CONFIRMED (pending shop owner / webhook verification) and emails the shop owner.
 */
export async function confirmCustomerTransfer(orderId) {
  const updated = await csvStorage.mutate(async (rows) => {
    const nowIso = new Date().toISOString();
    const orderRow = rows.find((r) => r.record_type === 'order' && r.record_id === orderId);
    if (!orderRow) {
      const err = new Error('Không tìm thấy đơn hàng.');
      err.statusCode = 404;
      throw err;
    }

    const orderItems = rows
      .filter((r) => r.record_type === 'order_item' && r.parent_id === orderId)
      .map((r) => ({
        name: r.name,
        slug: r.slug,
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
        items: orderItems,
      },
    };
  });

  let emailResult = { sent: false };
  try {
    emailResult = await sendOwnerOrderNotification(
      updated.order,
      updated.items,
      'Khách đã bấm "Đã chuyển tiền" — vui lòng kiểm tra tài khoản'
    );
  } catch (err) {
    console.error('[EMAIL_ERROR]', err.message);
    emailResult = { sent: false, error: 'Ghi nhận đơn thành công nhưng gửi email thông báo thất bại.' };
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

export async function getOrderPaymentStatus(orderId) {
  const rows = await csvStorage.readAll();
  const orderRow = rows.find((r) => r.record_type === 'order' && r.record_id === orderId);
  if (!orderRow) {
    const err = new Error('Không tìm thấy đơn hàng.');
    err.statusCode = 404;
    throw err;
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
        ? buildSepayQrInfo({ amountVnd: totalVnd, paymentCode: orderRow.payment_code })
        : null,
  };
}

export async function handleSepayWebhook(authHeader, payload) {
  const expectedSecret = (process.env.SEPAY_WEBHOOK_SECRET || '').trim();
  if (!expectedSecret) {
    const err = new Error('Webhook secret chưa được cấu hình.');
    err.statusCode = 503;
    throw err;
  }

  if (authHeader !== `Apikey ${expectedSecret}`) {
    const err = new Error('Unauthorized webhook.');
    err.statusCode = 401;
    throw err;
  }

  if (!payload || payload.transferType !== 'in') {
    return { success: true, ignored: true };
  }

  const sepayTxId = String(payload.id || '').trim();
  const transferAmount = Number(payload.transferAmount) || 0;
  const rawCode = String(payload.code || payload.content || '').toUpperCase();
  const referenceCode = String(payload.referenceCode || '').trim();

  const webhookResult = await csvStorage.mutate(async (rows) => {
    if (
      sepayTxId &&
      rows.some((r) => r.record_type === 'payment' && r.sepay_transaction_id === sepayTxId)
    ) {
      return { rows, result: { success: true, duplicate: true } };
    }

    const orderRow = rows.find(
      (r) =>
        r.record_type === 'order' &&
        r.payment_code &&
        rawCode.includes(r.payment_code.toUpperCase())
    );

    if (!orderRow) {
      return { rows, result: { success: true, matched: false } };
    }

    const expectedAmount = Number(orderRow.total_vnd) || 0;
    if (orderRow.payment_status === 'PAID' || transferAmount < expectedAmount) {
      return { rows, result: { success: true, matched: true, paid: false } };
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
        success: true,
        matched: true,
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

  if (webhookResult.paid && webhookResult.order) {
    try {
      await sendOwnerOrderNotification(
        webhookResult.order,
        webhookResult.items,
        'SePay đã xác nhận nhận tiền tự động (PAID)'
      );
    } catch (err) {
      console.error('[EMAIL_ERROR]', err.message);
    }
  }

  return { success: true };
}
