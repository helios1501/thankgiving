import net from 'node:net';
import tls from 'node:tls';

function encodeMimeHeader(text) {
  return `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;
}

function formatVnd(amount) {
  return `${(Number(amount) || 0).toLocaleString('vi-VN')}đ`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildOrderEmailContent(order, items, triggerLabel) {
  const subject = `[Merry & Gather] Đơn hàng ${order.orderId} (${triggerLabel}) - ${formatVnd(order.totalVnd)}`;

  const itemLinesText = items
    .map((i) => `- ${i.name} x${i.quantity}: ${formatVnd(i.priceVnd * i.quantity)}`)
    .join('\n');

  const text = [
    `ĐƠN HÀNG MỚI TẠI MERRY & GATHER`,
    `Trạng thái: ${triggerLabel}`,
    `Mã đơn hàng: ${order.orderId}`,
    `Mã thanh toán: ${order.paymentCode}`,
    `Phương thức: ${order.paymentMethod === 'SEPAY' ? 'Chuyển khoản ngân hàng (QR)' : 'COD (Thanh toán khi nhận hàng)'}`,
    ``,
    `KHÁCH HÀNG:`,
    `- Họ tên: ${order.customerName}`,
    `- SĐT: ${order.customerPhone}`,
    `- Email: ${order.customerEmail}`,
    `- Địa chỉ: ${order.shippingAddress}`,
    order.shippingNote ? `- Ghi chú / Thiệp viết tay: ${order.shippingNote}` : '',
    ``,
    `SẢN PHẨM:`,
    itemLinesText,
    ``,
    `Tạm tính: ${formatVnd(order.subtotalVnd)}`,
    `Giảm giá: ${formatVnd(order.discountVnd)}`,
    `Phí vận chuyển: ${order.shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(order.shippingFeeVnd)}`,
    `TỔNG THANH TOÁN: ${formatVnd(order.totalVnd)}`,
  ]
    .filter(Boolean)
    .join('\n');

  const itemRowsHtml = items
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
        ${itemRowsHtml}
        <tr><td style="padding:8px 0;">Tạm tính</td><td style="text-align:right;">${formatVnd(order.subtotalVnd)}</td></tr>
        ${order.discountVnd > 0 ? `<tr><td style="padding:4px 0;">Ưu đãi</td><td style="text-align:right;">-${formatVnd(order.discountVnd)}</td></tr>` : ''}
        <tr><td style="padding:4px 0;">Phí vận chuyển</td><td style="text-align:right;">${order.shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(order.shippingFeeVnd)}</td></tr>
        <tr><td style="padding:10px 0 0;font-weight:bold;font-size:16px;">Tổng thanh toán</td><td style="padding:10px 0 0;text-align:right;font-weight:bold;font-size:16px;color:#762a36;">${formatVnd(order.totalVnd)}</td></tr>
      </table>
    </div>
  </div>`;

  return { subject, text, html };
}

/**
 * Minimal dependency-free SMTP client supporting port 465 (SMTPS) and 587 (STARTTLS).
 */
async function sendViaSmtp({ host, port, user, pass, from, to, subject, text, html }) {
  const isImplicitTls = Number(port) === 465;

  const createLineReader = (sock) => {
    let buffer = '';
    const waiters = [];

    sock.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (waiters.length > 0) {
        const lines = buffer.split(/\r\n/);
        let completeEnd = -1;
        for (let i = 0; i < lines.length - 1; i += 1) {
          if (/^\d{3} /.test(lines[i])) {
            completeEnd = i;
            break;
          }
        }
        if (completeEnd === -1) break;
        const msg = lines.slice(0, completeEnd + 1).join('\r\n');
        buffer = lines.slice(completeEnd + 1).join('\r\n');
        const resolve = waiters.shift();
        resolve(msg);
      }
    });

    return () =>
      new Promise((resolve, reject) => {
        const lines = buffer.split(/\r\n/);
        for (let i = 0; i < lines.length - 1; i += 1) {
          if (/^\d{3} /.test(lines[i])) {
            const msg = lines.slice(0, i + 1).join('\r\n');
            buffer = lines.slice(i + 1).join('\r\n');
            resolve(msg);
            return;
          }
        }
        waiters.push(resolve);
        sock.once('error', reject);
      });
  };

  let socket = isImplicitTls
    ? tls.connect({ host, port: Number(port), servername: host })
    : net.connect({ host, port: Number(port) });

  await new Promise((resolve, reject) => {
    socket.once(isImplicitTls ? 'secureConnect' : 'connect', resolve);
    socket.once('error', reject);
  });

  let readReply = createLineReader(socket);
  const cmd = async (line, expectedPrefix) => {
    if (line !== null) socket.write(`${line}\r\n`);
    const reply = await readReply();
    if (!reply.startsWith(expectedPrefix)) {
      throw new Error(`SMTP error after "${line || 'CONNECT'}": ${reply}`);
    }
    return reply;
  };

  try {
    await cmd(null, '220');
    await cmd('EHLO merryandgather.local', '250');

    if (!isImplicitTls) {
      await cmd('STARTTLS', '220');
      socket = tls.connect({ socket, servername: host });
      await new Promise((resolve, reject) => {
        socket.once('secureConnect', resolve);
        socket.once('error', reject);
      });
      readReply = createLineReader(socket);
      await cmd('EHLO merryandgather.local', '250');
    }

    await cmd('AUTH LOGIN', '334');
    await cmd(Buffer.from(user, 'utf8').toString('base64'), '334');
    await cmd(Buffer.from(pass, 'utf8').toString('base64'), '235');

    await cmd(`MAIL FROM:<${from}>`, '250');
    await cmd(`RCPT TO:<${to}>`, '250');
    await cmd('DATA', '354');

    const boundary = `mg_${Date.now().toString(16)}`;
    const mimeMessage = [
      `From: Merry & Gather <${from}>`,
      `To: <${to}>`,
      `Subject: ${encodeMimeHeader(subject)}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: base64`,
      ``,
      Buffer.from(text, 'utf8').toString('base64'),
      ``,
      `--${boundary}`,
      `Content-Type: text/html; charset=UTF-8`,
      `Content-Transfer-Encoding: base64`,
      ``,
      Buffer.from(html, 'utf8').toString('base64'),
      ``,
      `--${boundary}--`,
      `.`,
    ].join('\r\n');

    await cmd(mimeMessage, '250');
    await cmd('QUIT', '221');
  } finally {
    socket.end();
  }
}

export async function sendOwnerOrderNotification(order, items, triggerLabel) {
  const to = process.env.ORDER_NOTIFY_EMAIL || process.env.SMTP_USER;
  const resendKey = process.env.RESEND_API_KEY;
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT || '587';
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || smtpUser || 'orders@merryandgather.vn';

  const { subject, text, html } = buildOrderEmailContent(order, items, triggerLabel);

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
    await sendViaSmtp({
      host: smtpHost,
      port: smtpPort,
      user: smtpUser,
      pass: smtpPass,
      from,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, provider: 'smtp', recipient: to };
  }

  console.info('[EMAIL_PREVIEW_NOT_CONFIGURED]', {
    to: to || '(missing ORDER_NOTIFY_EMAIL)',
    subject,
    orderId: order.orderId,
    paymentCode: order.paymentCode,
    totalVnd: order.totalVnd,
  });

  return {
    sent: false,
    provider: 'none',
    reason: 'Chưa cấu hình SMTP hoặc RESEND_API_KEY trong .env',
  };
}
