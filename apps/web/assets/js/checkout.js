import {
  addToCart,
  clearCart,
  formatVnd,
  getCartDetails,
  removeFromCart,
  updateCartQuantity,
} from './cart.js';
import {
  bindCopyChips,
  buildDoneSummaryHtml,
  getApiBase,
  renderQrBoxHtml,
} from './qr-ui.js';

const WARDS_BY_PROVINCE = {
  'TP. Hồ Chí Minh': ['Phường Bến Nghé', 'Phường Bến Thành', 'Phường Thảo Điền', 'Phường Phú Mỹ Hưng'],
  'Hà Nội': ['Phường Tràng Tiền', 'Phường Hàng Bài', 'Phường Quảng An', 'Phường Trung Hòa'],
  'Đà Nẵng': ['Phường Hải Châu I', 'Phường Thạch Thang', 'Phường An Hải Bắc', 'Phường Mỹ An'],
  'Tỉnh/Thành khác': ['Phường Trung tâm', 'Xã/Phường khác'],
};

let promoApplied = false;
let activeOrderId = null;
let countdownTimer = null;
let pollTimer = null;

function initProvinceSelect() {
  const provinceEl = document.getElementById('checkout-province');
  const wardEl = document.getElementById('checkout-ward');
  if (!provinceEl || !wardEl) return;

  const populateWards = (province) => {
    const wards = WARDS_BY_PROVINCE[province] || [];
    wardEl.innerHTML = `<option value="">Chọn phường / xã</option>${wards
      .map((w) => `<option value="${w}">${w}</option>`)
      .join('')}`;
  };

  provinceEl.addEventListener('change', () => populateWards(provinceEl.value));
}

function renderSummary() {
  const itemsEl = document.getElementById('summary-items');
  const countEl = document.getElementById('summary-count');
  const subtotalEl = document.getElementById('summary-subtotal');
  const shippingEl = document.getElementById('summary-shipping');
  const shippingMethodPriceEl = document.getElementById('shipping-method-price');
  const discountRowEl = document.getElementById('summary-discount-row');
  const discountValEl = document.getElementById('summary-discount');
  const totalEl = document.getElementById('summary-total');
  const submitPriceEl = document.getElementById('checkout-submit-price');
  const submitBtn = document.getElementById('checkout-submit-btn');

  if (!itemsEl) return;

  const { items, totalCount, subtotalVnd, shippingFeeVnd } = getCartDetails();
  const discountVnd = promoApplied && subtotalVnd > 0 ? Math.round(subtotalVnd * 0.1) : 0;
  const finalTotal = Math.max(0, subtotalVnd - discountVnd + shippingFeeVnd);

  if (countEl) countEl.textContent = `${totalCount} sản phẩm`;
  if (subtotalEl) subtotalEl.textContent = formatVnd(subtotalVnd);

  const shippingLabel =
    items.length === 0 ? '0đ' : shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(shippingFeeVnd);
  if (shippingEl) shippingEl.textContent = shippingLabel;
  if (shippingMethodPriceEl) {
    shippingMethodPriceEl.textContent =
      items.length > 0 && shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(30000);
  }

  if (discountRowEl && discountValEl) {
    discountRowEl.hidden = discountVnd === 0;
    discountValEl.textContent = `-${formatVnd(discountVnd)}`;
  }

  if (totalEl) totalEl.textContent = formatVnd(finalTotal);
  if (submitPriceEl) submitPriceEl.textContent = formatVnd(finalTotal);
  if (submitBtn) submitBtn.disabled = items.length === 0;

  if (items.length === 0) {
    itemsEl.innerHTML = `
      <div class="empty-state-box" style="padding:1.5rem 1rem;background:var(--color-cream);">
        <p style="color:var(--color-muted);">Chưa có sản phẩm nào trong giỏ hàng.</p>
        <div style="display:flex;flex-direction:column;gap:0.6rem;margin-top:1rem;">
          <button type="button" class="btn btn--outline" id="demo-add-wreath">Thêm Vòng nguyệt quế Evergreen</button>
          <a href="/collections/" class="inline-link" style="justify-content:center;">Xem tất cả sản phẩm ↗</a>
        </div>
      </div>
    `;
    const demoBtn = document.getElementById('demo-add-wreath');
    if (demoBtn) {
      demoBtn.addEventListener('click', () => {
        addToCart('vong-nguyet-que-evergreen', 1);
      });
    }
    return;
  }

  itemsEl.innerHTML = items
    .map(
      (item) => `
      <div class="summary-item">
        <img class="summary-item__img" src="${item.primary_image}" alt="${item.name}" width="64" height="64">
        <div>
          <p class="summary-item__name">${item.name}</p>
          <p class="summary-item__meta">${item.variant_label || item.category} · Số lượng: ${item.quantity}</p>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-top:0.35rem;">
            <p class="summary-item__price" style="margin-top:0;">${formatVnd(item.line_total_vnd)}</p>
            <div style="display:flex;gap:0.5rem;font-size:0.75rem;color:var(--color-muted);">
              <button type="button" data-sum-dec="${item.slug}" aria-label="Giảm ${item.name}">−</button>
              <button type="button" data-sum-inc="${item.slug}" aria-label="Tăng ${item.name}">+</button>
              <button type="button" data-sum-del="${item.slug}" aria-label="Xóa ${item.name}">Xóa</button>
            </div>
          </div>
        </div>
      </div>
    `
    )
    .join('');

  itemsEl.querySelectorAll('[data-sum-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = items.find((i) => i.slug === btn.dataset.sumDec);
      if (target) updateCartQuantity(target.slug, target.quantity - 1);
    });
  });
  itemsEl.querySelectorAll('[data-sum-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = items.find((i) => i.slug === btn.dataset.sumInc);
      if (target) updateCartQuantity(target.slug, target.quantity + 1);
    });
  });
  itemsEl.querySelectorAll('[data-sum-del]').forEach((btn) => {
    btn.addEventListener('click', () => removeFromCart(btn.dataset.sumDel));
  });
}

function renderCartPage() {
  const listEl = document.getElementById('cart-page-items');
  const subtotalEl = document.getElementById('cart-page-subtotal');
  const shippingEl = document.getElementById('cart-page-shipping');
  const totalEl = document.getElementById('cart-page-total');
  const checkoutLink = document.getElementById('cart-page-checkout-link');
  if (!listEl) return;

  const { items, subtotalVnd, shippingFeeVnd, totalVnd } = getCartDetails();
  if (subtotalEl) subtotalEl.textContent = formatVnd(subtotalVnd);
  if (shippingEl) {
    shippingEl.textContent =
      items.length === 0 ? '0đ' : shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(shippingFeeVnd);
  }
  if (totalEl) totalEl.textContent = formatVnd(totalVnd);
  if (checkoutLink) checkoutLink.classList.toggle('is-disabled', items.length === 0);

  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state-box">
        <p class="heading-serif" style="font-size:1.5rem;">Giỏ hàng của bạn đang trống</p>
        <p style="margin-top:0.5rem;color:var(--color-muted);">Khám phá các món đồ trang trí Giáng sinh, Thanksgiving và quà tặng ấm áp.</p>
        <a href="/collections/" class="btn btn--primary" style="margin-top:1.5rem;">Khám phá sản phẩm ↗</a>
      </div>
    `;
    return;
  }

  listEl.innerHTML = `
    <ul class="cart-drawer__items">
      ${items
        .map(
          (item) => `
          <li class="cart-item" style="grid-template-columns:96px 1fr;">
            <img class="cart-item__img" style="width:96px;height:96px;" src="${item.primary_image}" alt="${item.name}" width="96" height="96">
            <div>
              <div class="cart-item__top">
                <a class="cart-item__name" style="font-size:1.3rem;" href="/products/${item.slug}/">${item.name}</a>
                <button type="button" class="cart-item__remove" data-page-del="${item.slug}">Xóa</button>
              </div>
              <p class="cart-item__meta">${item.variant_label || item.category} · Đơn giá ${formatVnd(item.price_vnd)}</p>
              <div class="cart-item__bottom">
                <div class="qty-stepper qty-stepper--sm">
                  <button type="button" class="qty-stepper__btn" data-page-dec="${item.slug}" aria-label="Giảm số lượng">−</button>
                  <span class="qty-stepper__value">${item.quantity}</span>
                  <button type="button" class="qty-stepper__btn" data-page-inc="${item.slug}" aria-label="Tăng số lượng">+</button>
                </div>
                <span class="cart-item__price">${formatVnd(item.line_total_vnd)}</span>
              </div>
            </div>
          </li>
        `
        )
        .join('')}
    </ul>
  `;

  listEl.querySelectorAll('[data-page-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = items.find((i) => i.slug === btn.dataset.pageDec);
      if (found) updateCartQuantity(found.slug, found.quantity - 1);
    });
  });
  listEl.querySelectorAll('[data-page-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = items.find((i) => i.slug === btn.dataset.pageInc);
      if (found) updateCartQuantity(found.slug, found.quantity + 1);
    });
  });
  listEl.querySelectorAll('[data-page-del]').forEach((btn) => {
    btn.addEventListener('click', () => removeFromCart(btn.dataset.pageDel));
  });
}

function stopModalTimers() {
  if (countdownTimer) clearInterval(countdownTimer);
  if (pollTimer) clearInterval(pollTimer);
  countdownTimer = null;
  pollTimer = null;
}

function closePaymentModal() {
  const modal = document.getElementById('payment-qr-modal');
  if (modal) modal.hidden = true;
  stopModalTimers();
}

function showModalDoneState(data, isCod = false) {
  const modal = document.getElementById('payment-qr-modal');
  const payStep = document.getElementById('qr-modal-step-pay');
  const doneStep = document.getElementById('qr-modal-step-done');
  const doneTitle = document.getElementById('done-modal-title');
  const doneSummary = document.getElementById('done-modal-summary');
  if (!modal || !payStep || !doneStep) return;

  stopModalTimers();
  payStep.hidden = true;
  doneStep.hidden = false;
  if (doneTitle) {
    doneTitle.textContent = isCod
      ? 'Đặt hàng thành công'
      : 'Đã ghi nhận xác nhận chuyển khoản';
  }
  if (doneSummary) {
    doneSummary.innerHTML = buildDoneSummaryHtml(data, isCod);
  }
  modal.hidden = false;
}

function openQrPaymentModal(orderData) {
  const modal = document.getElementById('payment-qr-modal');
  const payStep = document.getElementById('qr-modal-step-pay');
  const doneStep = document.getElementById('qr-modal-step-done');
  if (!modal || !payStep || !doneStep) return;

  activeOrderId = orderData.orderId;
  payStep.hidden = false;
  doneStep.hidden = true;

  document.getElementById('qr-order-id').textContent = orderData.orderId;
  document.getElementById('qr-bank-code').textContent = orderData.qr?.bankCode || '—';
  document.getElementById('qr-account-number').textContent = orderData.qr?.accountNumber || '—';
  document.getElementById('qr-account-name').textContent = orderData.qr?.accountName || '—';
  document.getElementById('qr-amount').textContent = formatVnd(orderData.totalVnd);
  document.getElementById('qr-payment-code').textContent = orderData.paymentCode;
  document.getElementById('qr-status-label').textContent = 'Chờ chuyển khoản';
  document.getElementById('qr-modal-error').textContent = '';

  const paymentPageLink = document.getElementById('open-payment-page-link');
  if (paymentPageLink) {
    paymentPageLink.href = `/payment/?orderId=${encodeURIComponent(orderData.orderId)}`;
  }

  const qrContainer = document.getElementById('qr-image-container');
  if (qrContainer) {
    qrContainer.innerHTML = renderQrBoxHtml(
      orderData.qr,
      orderData.paymentCode,
      orderData.totalVnd
    );
  }

  stopModalTimers();
  let remainingSec = (orderData.expiresMinutes || 30) * 60;
  const countdownEl = document.getElementById('qr-countdown');
  const renderCountdown = () => {
    const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const secs = String(remainingSec % 60).padStart(2, '0');
    if (countdownEl) countdownEl.textContent = `${mins}:${secs}`;
  };
  renderCountdown();
  countdownTimer = setInterval(() => {
    remainingSec = Math.max(0, remainingSec - 1);
    renderCountdown();
    if (remainingSec === 0) {
      stopModalTimers();
      document.getElementById('qr-status-label').textContent = 'Hết thời gian giữ đơn';
    }
  }, 1000);

  // Poll backend payment status in case SePay webhook marks PAID automatically
  pollTimer = setInterval(async () => {
    if (!activeOrderId) return;
    try {
      const res = await fetch(`${getApiBase()}/orders/${activeOrderId}/payment-status`);
      if (!res.ok) return;
      const statusData = await res.json();
      if (statusData.paymentStatus === 'PAID') {
        clearCart();
        showModalDoneState(statusData, false);
      }
    } catch {
      // ignore transient poll error
    }
  }, 5000);

  modal.hidden = false;
  bindCopyChips(modal);
}

function initModalEvents() {
  const modal = document.getElementById('payment-qr-modal');
  const closeBtn = document.getElementById('qr-modal-close');
  const confirmBtn = document.getElementById('confirm-transfer-btn');
  const errorEl = document.getElementById('qr-modal-error');
  if (!modal) return;

  if (closeBtn) {
    closeBtn.addEventListener('click', closePaymentModal);
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closePaymentModal();
  });

  if (confirmBtn) {
    confirmBtn.addEventListener('click', async () => {
      if (!activeOrderId) return;
      confirmBtn.disabled = true;
      const origHtml = confirmBtn.innerHTML;
      confirmBtn.textContent = 'Đang gửi xác nhận & email đơn hàng...';
      if (errorEl) errorEl.textContent = '';

      try {
        const res = await fetch(
          `${getApiBase()}/orders/${encodeURIComponent(activeOrderId)}/confirm-transfer`,
          { method: 'POST' }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Không thể xác nhận chuyển khoản.');
        }
        clearCart();
        showModalDoneState(data, false);
      } catch (err) {
        if (errorEl) errorEl.textContent = err.message;
      } finally {
        confirmBtn.disabled = false;
        confirmBtn.innerHTML = origHtml;
      }
    });
  }
}

function initCheckoutForm() {
  const form = document.getElementById('checkout-form');
  const giftCheckbox = document.getElementById('gift-wrap-checkbox');
  const giftNoteBox = document.getElementById('gift-note-box');
  const promoBtn = document.getElementById('apply-promo-btn');
  const promoInput = document.getElementById('promo-code-input');
  const promoMsg = document.getElementById('promo-message');
  const statusBanner = document.getElementById('order-status-banner');
  const submitBtn = document.getElementById('checkout-submit-btn');
  if (!form) return;

  if (giftCheckbox && giftNoteBox) {
    giftCheckbox.addEventListener('change', () => {
      giftNoteBox.hidden = !giftCheckbox.checked;
    });
  }

  document.querySelectorAll('input[name="payment_method"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      document.querySelectorAll('[data-payment-card]').forEach((card) => {
        card.classList.toggle('is-selected', card.contains(radio) && radio.checked);
      });
    });
  });

  if (promoBtn && promoInput && promoMsg) {
    promoBtn.addEventListener('click', () => {
      const code = promoInput.value.trim().toUpperCase();
      if (!code) {
        promoApplied = false;
        promoMsg.textContent = 'Vui lòng nhập mã ưu đãi.';
        renderSummary();
        return;
      }
      if (code === 'MERRY10') {
        promoApplied = true;
        promoMsg.textContent = 'Đã áp dụng ưu đãi 10% (máy chủ sẽ xác thực lại khi đặt hàng).';
      } else {
        promoApplied = false;
        promoMsg.textContent = 'Mã ưu đãi chưa hợp lệ.';
      }
      renderSummary();
    });
  }

  const setFieldError = (id, message) => {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}-error`);
    if (input) input.classList.toggle('is-invalid', Boolean(message));
    if (err) err.textContent = message || '';
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { items } = getCartDetails();
    if (items.length === 0) return;

    const email = document.getElementById('checkout-email')?.value.trim() || '';
    const fullName = document.getElementById('checkout-name')?.value.trim() || '';
    const phone = document.getElementById('checkout-phone')?.value.trim() || '';
    const province = document.getElementById('checkout-province')?.value.trim() || '';
    const ward = document.getElementById('checkout-ward')?.value.trim() || '';
    const address = document.getElementById('checkout-address')?.value.trim() || '';
    const paymentMethod =
      form.querySelector('input[name="payment_method"]:checked')?.value || 'SEPAY';
    const giftWrap = Boolean(giftCheckbox?.checked);
    const giftNote = document.getElementById('gift-note-input')?.value.trim() || '';
    const promoCode = promoApplied ? promoInput?.value.trim().toUpperCase() : '';

    let hasError = false;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError('checkout-email', 'Vui lòng nhập email hợp lệ.');
      hasError = true;
    } else setFieldError('checkout-email', '');

    if (fullName.length < 2) {
      setFieldError('checkout-name', 'Vui lòng nhập họ và tên người nhận.');
      hasError = true;
    } else setFieldError('checkout-name', '');

    if (!/^(0|\+84)\d{9,10}$/.test(phone.replace(/\s+/g, ''))) {
      setFieldError('checkout-phone', 'Số điện thoại Việt Nam chưa đúng định dạng.');
      hasError = true;
    } else setFieldError('checkout-phone', '');

    if (!province) {
      setFieldError('checkout-province', 'Vui lòng chọn tỉnh / thành phố.');
      hasError = true;
    } else setFieldError('checkout-province', '');

    if (!ward) {
      setFieldError('checkout-ward', 'Vui lòng chọn phường / xã.');
      hasError = true;
    } else setFieldError('checkout-ward', '');

    if (address.length < 5) {
      setFieldError('checkout-address', 'Vui lòng nhập địa chỉ cụ thể.');
      hasError = true;
    } else setFieldError('checkout-address', '');

    if (hasError) {
      const firstInvalid = form.querySelector('.is-invalid');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    if (statusBanner) statusBanner.hidden = true;
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await fetch(`${getApiBase()}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ slug: i.slug, quantity: i.quantity })),
          email,
          customerName: fullName,
          customerPhone: phone,
          shippingAddress: `${address}, ${ward}, ${province}`,
          paymentMethod,
          giftWrap,
          giftNote,
          promoCode,
        }),
      });

      const orderData = await res.json();
      if (!res.ok) {
        throw new Error(orderData.error || 'Không thể tạo đơn hàng.');
      }

      if (orderData.paymentMethod === 'SEPAY') {
        openQrPaymentModal(orderData);
      } else {
        clearCart();
        showModalDoneState(orderData, true);
      }
    } catch (err) {
      if (statusBanner) {
        statusBanner.hidden = false;
        statusBanner.innerHTML = `<strong>Không thể xử lý đơn hàng:</strong> ${err.message}<br><span style="font-size:0.75rem;color:var(--color-muted);">Hãy đảm bảo bạn đang chạy server qua <code>npm run preview:web</code> hoặc <code>npm run start:api</code>.</span>`;
        statusBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } finally {
      if (submitBtn) submitBtn.disabled = getCartDetails().items.length === 0;
    }
  });
}

initProvinceSelect();
initModalEvents();
renderSummary();
renderCartPage();
initCheckoutForm();

window.addEventListener('mg:cart-updated', () => {
  renderSummary();
  renderCartPage();
});
