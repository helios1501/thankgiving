import {
  addToCart,
  formatVnd,
  getCartDetails,
  removeFromCart,
  updateCartQuantity,
} from './cart.js';

const WARDS_BY_PROVINCE = {
  'TP. Hồ Chí Minh': ['Phường Bến Nghé', 'Phường Bến Thành', 'Phường Thảo Điền', 'Phường Phú Mỹ Hưng'],
  'Hà Nội': ['Phường Tràng Tiền', 'Phường Hàng Bài', 'Phường Quảng An', 'Phường Trung Hòa'],
  'Đà Nẵng': ['Phường Hải Châu I', 'Phường Thạch Thang', 'Phường An Hải Bắc', 'Phường Mỹ An'],
  'Tỉnh/Thành khác': ['Phường Trung tâm', 'Xã/Phường khác'],
};

let promoApplied = false;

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
  if (shippingEl) shippingEl.textContent = items.length === 0 ? '0đ' : shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(shippingFeeVnd);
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

function initCheckoutForm() {
  const form = document.getElementById('checkout-form');
  const giftCheckbox = document.getElementById('gift-wrap-checkbox');
  const giftNoteBox = document.getElementById('gift-note-box');
  const promoBtn = document.getElementById('apply-promo-btn');
  const promoInput = document.getElementById('promo-code-input');
  const promoMsg = document.getElementById('promo-message');
  const statusBanner = document.getElementById('order-status-banner');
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
        promoMsg.textContent = 'Đã áp dụng tạm tính ưu đãi 10% (sẽ được xác thực lại ở máy chủ).';
      } else {
        promoApplied = false;
        promoMsg.textContent = 'Mã ưu đãi chưa hợp lệ hoặc chưa áp dụng trong bản tĩnh.';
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

  form.addEventListener('submit', (e) => {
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
      form.querySelector('input[name="payment_method"]:checked')?.value || 'COD';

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

    if (statusBanner) {
      statusBanner.hidden = false;
      statusBanner.innerHTML =
        paymentMethod === 'SEPAY'
          ? `<strong>Dữ liệu đơn hàng hợp lệ (${fullName} · ${phone}).</strong><br>Chức năng tạo đơn trên máy chủ (NestJS + CSV) và QR SePay được triển khai ở Phase 3–4. Bạn có thể xem cấu trúc màn hình thanh toán tại <a href="/payment/" style="text-decoration:underline;">trang hướng dẫn thanh toán</a>.`
          : `<strong>Dữ liệu đơn hàng COD hợp lệ (${fullName} · ${phone}).</strong><br>Giao diện Phase 2 đã xác thực thông tin giao hàng tới ${address}, ${ward}, ${province}. API lưu đơn hàng vào CSV sẽ được kết nối ở Phase 3.`;
      statusBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
}

initProvinceSelect();
renderSummary();
renderCartPage();
initCheckoutForm();

window.addEventListener('mg:cart-updated', () => {
  renderSummary();
  renderCartPage();
});
