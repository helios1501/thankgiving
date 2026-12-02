import { clearCart, formatVnd } from './cart.js';
import {
  bindCopyChips,
  buildDoneSummaryHtml,
  getApiBase,
  renderQrBoxHtml,
} from './qr-ui.js';

async function initPaymentPage() {
  const root = document.getElementById('payment-page-root');
  if (!root) return;

  const orderId = new URLSearchParams(window.location.search).get('orderId');
  if (!orderId) {
    root.innerHTML = `
      <div class="summary-box">
        <p>Chưa có mã đơn hàng để thanh toán.</p>
        <div style="margin-top:1.25rem;display:flex;gap:0.75rem;flex-wrap:wrap;">
          <a href="/checkout/" class="btn btn--primary">Đi đến trang thanh toán ↗</a>
          <a href="/" class="btn btn--outline">Về trang chủ</a>
        </div>
      </div>
    `;
    return;
  }

  try {
    const res = await fetch(`${getApiBase()}/orders/${encodeURIComponent(orderId)}/payment-status`);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Không tìm thấy đơn hàng.');
    }

    if (data.paymentStatus === 'PAID' || data.paymentStatus === 'CUSTOMER_CONFIRMED') {
      root.innerHTML = `
        <div class="payment-success-box">
          ${buildDoneSummaryHtml(data, false)}
        </div>
        <div style="margin-top:1.25rem;">
          <a href="/" class="btn btn--primary">Về trang chủ ↗</a>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div class="summary-box">
        <div class="payment-qr-card" style="margin-top:0;">
          <div class="payment-qr-box">
            ${renderQrBoxHtml(data.qr, data.paymentCode, data.totalVnd)}
          </div>
          <div class="payment-qr-details">
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Mã đơn hàng</span>
              <span class="payment-detail-row__val">${data.orderId}</span>
            </div>
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Ngân hàng</span>
              <span class="payment-detail-row__val">${data.qr?.bankCode || '—'}</span>
            </div>
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Số tài khoản</span>
              <span class="payment-detail-row__val">
                <span id="page-qr-acc">${data.qr?.accountNumber || '—'}</span>
                <button type="button" class="copy-chip" data-copy-target="page-qr-acc">Sao chép</button>
              </span>
            </div>
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Chủ tài khoản</span>
              <span class="payment-detail-row__val">${data.qr?.accountName || '—'}</span>
            </div>
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Số tiền</span>
              <span class="payment-detail-row__val payment-detail-row__val--price">${formatVnd(data.totalVnd)}</span>
            </div>
            <div class="payment-detail-row" style="border-bottom:0;padding-bottom:0;">
              <span class="payment-detail-row__label">Nội dung CK</span>
              <span class="payment-detail-row__val">
                <span id="page-qr-code">${data.paymentCode}</span>
                <button type="button" class="copy-chip" data-copy-target="page-qr-code">Sao chép</button>
              </span>
            </div>
          </div>
        </div>
        <p class="form-error" id="page-qr-error" style="margin-top:0.75rem;"></p>
        <div class="payment-modal__actions">
          <button type="button" class="btn btn--primary btn--full" id="page-confirm-transfer">
            <span>Đã chuyển tiền</span>
            <span aria-hidden="true">↗</span>
          </button>
        </div>
      </div>
    `;

    bindCopyChips(root);
    const btn = document.getElementById('page-confirm-transfer');
    const errEl = document.getElementById('page-qr-error');
    if (btn) {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        btn.textContent = 'Đang gửi xác nhận...';
        try {
          const confirmRes = await fetch(
            `${getApiBase()}/orders/${encodeURIComponent(orderId)}/confirm-transfer`,
            { method: 'POST' }
          );
          const confirmData = await confirmRes.json();
          if (!confirmRes.ok) throw new Error(confirmData.error || 'Lỗi xác nhận.');
          clearCart();
          root.innerHTML = `
            <div class="payment-success-box">${buildDoneSummaryHtml(confirmData, false)}</div>
            <div style="margin-top:1.25rem;">
              <a href="/" class="btn btn--primary">Về trang chủ ↗</a>
            </div>
          `;
        } catch (err) {
          if (errEl) errEl.textContent = err.message;
          btn.disabled = false;
          btn.textContent = 'Đã chuyển tiền ↗';
        }
      });
    }
  } catch (err) {
    root.innerHTML = `<div class="summary-box"><p>${err.message}</p></div>`;
  }
}

initPaymentPage();
