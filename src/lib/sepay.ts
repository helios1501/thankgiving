import {
  OrderNotificationItem,
  OrderNotificationPayload,
  sendOwnerOrderNotification,
} from './email';
import { ensureRootEnvLoaded } from './env';
import {
  BankTransferConfig,
  fetchBankFromGoogleSheet,
} from './google-sheets';
import { findOrderByPaymentCode, listOrders, patchOrder, type OrderRecord } from './order-memory';

export interface SepayQrInfo {
  configured: boolean;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  paymentCode: string;
  qrUrl: string;
  source: 'google_sheet' | 'env' | 'unconfigured';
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

/** Finds an order whose payment code is contained in the given free text. */
function findOrderContainingCode(text: string): OrderRecord | undefined {
  const target = text.trim().toUpperCase();
  if (!target) return undefined;
  for (const order of listOrders()) {
    if (order.paymentCode.toUpperCase().includes(target)) return order;
  }
  return undefined;
}

export async function getActiveBankTransferConfig(): Promise<BankTransferConfig> {
  ensureRootEnvLoaded();
  const sheetBank = await fetchBankFromGoogleSheet();
  if (sheetBank && sheetBank.accountNumber && sheetBank.bankCode) {
    return sheetBank;
  }

  const bankCode = (process.env.SEPAY_BANK_CODE || '').trim();
  const bankName = (process.env.SEPAY_BANK_NAME || bankCode).trim();
  const accountNumber = (process.env.SEPAY_ACCOUNT_NUMBER || '').trim();
  const accountName = (process.env.SEPAY_ACCOUNT_NAME || '').trim();
  const notifyEmail = (process.env.ORDER_NOTIFY_EMAIL || '').trim();

  if (bankCode && accountNumber) {
    return {
      bankName: bankName || bankCode,
      bankCode,
      accountNumber,
      accountName: accountName || 'MERRY & GATHER',
      notifyEmail,
      source: 'env',
    };
  }

  return {
    bankName: 'Chưa cấu hình',
    bankCode: 'Chưa cấu hình',
    accountNumber: 'Chưa cấu hình',
    accountName: 'Chưa cấu hình',
    notifyEmail,
    source: 'unconfigured',
  };
}

export async function buildSepayQrInfo(
  amountVnd: number,
  paymentCode: string
): Promise<SepayQrInfo> {
  const bank = await getActiveBankTransferConfig();
  if (bank.source === 'unconfigured') {
    return {
      configured: false,
      bankName: bank.bankName,
      bankCode: bank.bankCode,
      accountNumber: bank.accountNumber,
      accountName: bank.accountName,
      amountVnd,
      paymentCode,
      qrUrl: '',
      source: 'unconfigured',
    };
  }

  const qrBank = bank.bankCode.trim();
  const qrUrl = `https://qr.sepay.vn/img?acc=${encodeURIComponent(
    bank.accountNumber
  )}&bank=${encodeURIComponent(qrBank)}&amount=${encodeURIComponent(
    String(amountVnd)
  )}&des=${encodeURIComponent(paymentCode)}`;

  return {
    configured: true,
    bankName: bank.bankName,
    bankCode: bank.bankCode,
    accountNumber: bank.accountNumber,
    accountName: bank.accountName,
    amountVnd,
    paymentCode,
    qrUrl,
    source: bank.source,
  };
}

/**
 * Handles an incoming SePay bank webhook.
 *
 * The webhook marks the matching in-memory order as PAID and emails the shop
 * owner. Because orders live only in memory, a webhook for an order created
 * before a server restart will not match — the shop owner is expected to
 * confirm payments manually.
 */
export async function processSepayWebhook(
  authHeader: string,
  payload: SepayWebhookPayload
): Promise<{ status: number; body: Record<string, unknown> }> {
  ensureRootEnvLoaded();
  const expectedSecret = (process.env.SEPAY_WEBHOOK_SECRET || '').trim();
  if (!expectedSecret) {
    return { status: 503, body: { error: 'Webhook secret chưa được cấu hình.' } };
  }
  if (authHeader !== `Apikey ${expectedSecret}`) {
    return { status: 401, body: { error: 'Unauthorized webhook.' } };
  }
  if (!payload || payload.transferType !== 'in') {
    return { status: 200, body: { success: true, ignored: true } };
  }

  const sepayTxId = String(payload.id || '').trim();
  const transferAmount = Number(payload.transferAmount) || 0;
  const rawCode = String(payload.code || payload.content || '').trim().toUpperCase();
  const referenceCode = String(payload.referenceCode || '').trim();

  // Match the order whose payment code appears in the transfer description.
  let matched = findOrderByPaymentCode(rawCode);
  if (!matched && rawCode) {
    matched = findOrderContainingCode(rawCode);
  }
  if (!matched) {
    return { status: 200, body: { success: true, matched: false } };
  }

  if (matched.paymentStatus === 'PAID') {
    return { status: 200, body: { success: true, alreadyPaid: true } };
  }
  if (transferAmount > 0 && transferAmount < matched.totalVnd) {
    return { status: 200, body: { success: true, matched: false, reason: 'amount_mismatch' } };
  }

  const nowIso = new Date().toISOString();
  const updated = patchOrder(matched.orderId, {
    paymentStatus: 'PAID',
    status: 'PAID',
    paidAt: nowIso,
  });
  if (!updated) {
    return { status: 200, body: { success: true, matched: false } };
  }

  try {
    const bank = await getActiveBankTransferConfig();
    await sendOwnerOrderNotification(
      {
        orderId: updated.orderId,
        paymentCode: updated.paymentCode,
        paymentMethod: updated.paymentMethod,
        paymentStatus: 'PAID',
        customerName: updated.customerName,
        customerPhone: updated.customerPhone,
        customerEmail: updated.customerEmail,
        shippingAddress: updated.shippingAddress,
        shippingNote: updated.shippingNote,
        subtotalVnd: updated.subtotalVnd,
        shippingFeeVnd: updated.shippingFeeVnd,
        discountVnd: updated.discountVnd,
        totalVnd: updated.totalVnd,
      },
      updated.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        priceVnd: i.priceVnd,
      })),
      `SePay đã xác nhận nhận tiền (${sepayTxId || referenceCode || 'PAID'})`,
      bank.notifyEmail || undefined
    );
  } catch (err) {
    console.error('[SEPAY_EMAIL_ERROR]', err instanceof Error ? err.message : String(err));
  }

  return { status: 200, body: { success: true, matched: true, paid: true } };
}

