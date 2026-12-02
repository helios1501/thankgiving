import { formatVnd } from './cart.js';

export function getApiBase() {
  const meta = document.querySelector('meta[name="mg-api-base"]');
  return (meta?.getAttribute('content') || '/api/v1').replace(/\/+$/, '');
}

export function renderPlaceholderQrSvg(paymentCode, amountVnd) {
  return `
    <svg width="176" height="176" viewBox="0 0 176 176" role="img" aria-label="Mã QR mẫu chờ cấu hình tài khoản ngân hàng">
      <rect width="176" height="176" fill="#FFFFFF"/>
      <rect x="12" y="12" width="42" height="42" fill="none" stroke="#1F352C" stroke-width="6"/>
      <rect x="24" y="24" width="18" height="18" fill="#1F352C"/>
      <rect x="122" y="12" width="42" height="42" fill="none" stroke="#1F352C" stroke-width="6"/>
      <rect x="134" y="24" width="18" height="18" fill="#1F352C"/>
      <rect x="12" y="122" width="42" height="42" fill="none" stroke="#1F352C" stroke-width="6"/>
      <rect x="24" y="134" width="18" height="18" fill="#1F352C"/>
      <g fill="#1F352C">
        <rect x="68" y="18" width="10" height="10"/><rect x="88" y="18" width="18" height="10"/>
        <rect x="68" y="38" width="22" height="10"/><rect x="98" y="38" width="12" height="10"/>
        <rect x="18" y="70" width="16" height="10"/><rect x="44" y="70" width="28" height="10"/>
        <rect x="84" y="70" width="18" height="18"/><rect x="114" y="70" width="16" height="10"/>
        <rect x="142" y="70" width="18" height="18"/><rect x="18" y="92" width="32" height="12"/>
        <rect x="64" y="96" width="12" height="22"/><rect x="94" y="98" width="26" height="12"/>
        <rect x="130" y="98" width="28" height="12"/><rect x="70" y="128" width="24" height="12"/>
        <rect x="106" y="128" width="18" height="12"/><rect x="136" y="128" width="24" height="24"/>
        <rect x="70" y="150" width="40" height="10"/><rect x="118" y="150" width="12" height="10"/>
      </g>
    </svg>
    <p style="margin-top:0.45rem;font-size:0.6875rem;text-align:center;color:var(--color-muted);line-height:1.35;">
      QR mẫu (${paymentCode} · ${formatVnd(amountVnd)})<br>Điền STK ngân hàng vào <code>.env</code> để tạo QR VietQR thật.
    </p>
  `;
}

export function renderQrBoxHtml(qr, paymentCode, totalVnd) {
  if (qr && qr.configured && qr.qrUrl) {
    return `
      <img src="${qr.qrUrl}" alt="Mã QR chuyển khoản ${paymentCode}" width="180" height="180">
      <span style="margin-top:0.4rem;font-size:0.6875rem;color:var(--color-muted);">Quét bằng app ngân hàng</span>
    `;
  }
  return renderPlaceholderQrSvg(paymentCode, totalVnd);
}

export function bindCopyChips(rootEl = document) {
  rootEl.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      const text = target.textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = 'Đã chép';
        setTimeout(() => {
          btn.textContent = orig;
        }, 1500);
      } catch {
        // Clipboard permission unavailable
      }
    });
  });
}

export function buildDoneSummaryHtml(data, isCod = false) {
  const emailNote = data.email?.sent
    ? `Thông tin đơn hàng đã được gửi qua email tới chủ shop (${data.email.recipient || ''}).`
    : `Đơn hàng đã được lưu vào hệ thống CSV. (${data.email?.reason || 'Email thông báo chưa cấu hình SMTP/Resend trong .env.'})`;

  return `
    <p><strong>Mã đơn hàng:</strong> ${data.orderId}</p>
    ${data.paymentCode ? `<p><strong>Mã thanh toán:</strong> ${data.paymentCode}</p>` : ''}
    <p><strong>Tổng thanh toán:</strong> ${formatVnd(data.totalVnd)}</p>
    <p style="margin-top:0.6rem;">
      ${
        isCod
          ? 'Đơn hàng thanh toán khi nhận hàng (COD) của bạn đã được tiếp nhận.'
          : 'Chúng tôi đã ghi nhận thông báo <strong>Đã chuyển tiền</strong> của bạn và sẽ kiểm tra giao dịch sớm nhất.'
      }
    </p>
    <p style="margin-top:0.5rem;font-size:0.75rem;color:var(--color-muted);">${emailNote}</p>
  `;
}
