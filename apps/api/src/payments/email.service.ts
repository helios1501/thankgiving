import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

export interface OrderNotificationPayload {
  orderId: string;
  paymentCode: string;
  paymentMethod: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  shippingNote: string;
  subtotalVnd: number;
  shippingFeeVnd: number;
  discountVnd: number;
  totalVnd: number;
}

export interface OrderNotificationItem {
  name: string;
  quantity: number;
  priceVnd: number;
}

export interface EmailSendResult {
  sent: boolean;
  provider: 'smtp' | 'resend' | 'none';
  recipient?: string;
  reason?: string;
}

function formatVnd(amount: number): string {
  return `${(Number(amount) || 0).toLocaleString('vi-VN')}đ`;
}

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  private buildContent(
    order: OrderNotificationPayload,
    items: OrderNotificationItem[],
    triggerLabel: string
  ) {
    const subject = `[Merry & Gather] Đơn hàng ${order.orderId} (${triggerLabel}) - ${formatVnd(order.totalVnd)}`;

    const text = [
      `ĐƠN HÀNG MỚI TẠI MERRY & GATHER`,
      `Trạng thái: ${triggerLabel}`,
      `Mã đơn hàng: ${order.orderId}`,
      `Mã thanh toán: ${order.paymentCode}`,
      `Phương thức: ${order.paymentMethod === 'SEPAY' ? 'Chuyển khoản ngân hàng (QR)' : 'COD'}`,
      ``,
      `KHÁCH HÀNG:`,
      `- Họ tên: ${order.customerName}`,
      `- SĐT: ${order.customerPhone}`,
      `- Email: ${order.customerEmail}`,
      `- Địa chỉ: ${order.shippingAddress}`,
      order.shippingNote ? `- Ghi chú / Thiệp viết tay: ${order.shippingNote}` : '',
      ``,
      `SẢN PHẨM:`,
      ...items.map((i) => `- ${i.name} x${i.quantity}: ${formatVnd(i.priceVnd * i.quantity)}`),
      ``,
      `Tạm tính: ${formatVnd(order.subtotalVnd)}`,
      `Giảm giá: ${formatVnd(order.discountVnd)}`,
      `Phí vận chuyển: ${order.shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(order.shippingFeeVnd)}`,
      `TỔNG THANH TOÁN: ${formatVnd(order.totalVnd)}`,
    ]
      .filter(Boolean)
      .join('\n');

    const rowsHtml = items
      .map(
        (i) => `
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #e2ddd3;">${escapeHtml(i.name)} × ${i.quantity}</td>
          <td style="padding:8px 0;border-bottom:1px solid #e2ddd3;text-align:right;">${formatVnd(i.priceVnd * i.quantity)}</td>
        </tr>`
      )
      .join('');

    const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f8f5ee;padding:24px;color:#222823;">
      <h2 style="margin:0 0 8px;color:#1f352c;">Merry &amp; Gather — Thông báo đơn hàng</h2>
      <p style="margin:0 0 16px;color:#762a36;font-weight:bold;">${escapeHtml(triggerLabel)}</p>
      <div style="background:#ffffff;padding:16px;border:1px solid #dfd9cd;margin-bottom:16px;">
        <p style="margin:4px 0;"><strong>Mã đơn:</strong> ${escapeHtml(order.orderId)}</p>
        <p style="margin:4px 0;"><strong>Mã chuyển khoản:</strong> ${escapeHtml(order.paymentCode)}</p>
        <p style="margin:4px 0;"><strong>Phương thức:</strong> ${order.paymentMethod === 'SEPAY' ? 'Chuyển khoản ngân hàng (QR)' : 'COD'}</p>
        <p style="margin:4px 0;"><strong>Trạng thái thanh toán:</strong> ${escapeHtml(order.paymentStatus)}</p>
      </div>
      <div style="background:#ffffff;padding:16px;border:1px solid #dfd9cd;margin-bottom:16px;">
        <h3 style="margin:0 0 8px;font-size:15px;">Thông tin nhận hàng</h3>
        <p style="margin:4px 0;"><strong>Họ tên:</strong> ${escapeHtml(order.customerName)}</p>
        <p style="margin:4px 0;"><strong>Số điện thoại:</strong> ${escapeHtml(order.customerPhone)}</p>
        <p style="margin:4px 0;"><strong>Email:</strong> ${escapeHtml(order.customerEmail)}</p>
        <p style="margin:4px 0;"><strong>Địa chỉ:</strong> ${escapeHtml(order.shippingAddress)}</p>
        ${order.shippingNote ? `<p style="margin:8px 0 0;padding:8px;background:#efece3;"><strong>Gói quà &amp; lời nhắn:</strong> ${escapeHtml(order.shippingNote)}</p>` : ''}
      </div>
      <div style="background:#ffffff;padding:16px;border:1px solid #dfd9cd;">
        <h3 style="margin:0 0 8px;font-size:15px;">Chi tiết sản phẩm</h3>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${rowsHtml}
          <tr><td style="padding:8px 0;">Tạm tính</td><td style="text-align:right;">${formatVnd(order.subtotalVnd)}</td></tr>
          ${order.discountVnd > 0 ? `<tr><td style="padding:4px 0;">Ưu đãi</td><td style="text-align:right;">-${formatVnd(order.discountVnd)}</td></tr>` : ''}
          <tr><td style="padding:4px 0;">Phí vận chuyển</td><td style="text-align:right;">${order.shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(order.shippingFeeVnd)}</td></tr>
          <tr><td style="padding:10px 0 0;font-weight:bold;font-size:16px;">Tổng thanh toán</td><td style="padding:10px 0 0;text-align:right;font-weight:bold;font-size:16px;color:#762a36;">${formatVnd(order.totalVnd)}</td></tr>
        </table>
      </div>
    </div>`;

    return { subject, text, html };
  }

  async sendOwnerOrderNotification(
    order: OrderNotificationPayload,
    items: OrderNotificationItem[],
    triggerLabel: string
  ): Promise<EmailSendResult> {
    const to = (process.env.ORDER_NOTIFY_EMAIL || process.env.SMTP_USER || '').trim();
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const smtpHost = (process.env.SMTP_HOST || '').trim();
    const smtpPort = Number(process.env.SMTP_PORT || 587);
    const smtpUser = (process.env.SMTP_USER || '').trim();
    const smtpPass = (process.env.SMTP_PASS || '').trim();
    const from = (process.env.SMTP_FROM || smtpUser || 'orders@merryandgather.vn').trim();

    const { subject, text, html } = this.buildContent(order, items, triggerLabel);

    if (resendKey && to) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], subject, html, text }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Resend API error (${res.status}): ${errBody}`);
      }
      return { sent: true, provider: 'resend', recipient: to };
    }

    if (smtpHost && smtpUser && smtpPass && to) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });

      await transporter.sendMail({
        from: `Merry & Gather <${from}>`,
        to,
        subject,
        text,
        html,
      });

      return { sent: true, provider: 'smtp', recipient: to };
    }

    this.logger.warn(
      `[EMAIL_PREVIEW_NOT_CONFIGURED] orderId=${order.orderId} paymentCode=${order.paymentCode} total=${order.totalVnd}`
    );

    return {
      sent: false,
      provider: 'none',
      reason: 'Chưa cấu hình SMTP hoặc RESEND_API_KEY trong .env',
    };
  }
}
