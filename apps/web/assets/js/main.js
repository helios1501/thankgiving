import { PRODUCTS } from './catalog-data.js';
import {
  addToCart,
  formatVnd,
  getCartDetails,
  getWishlist,
  removeFromCart,
  toggleWishlist,
  updateCartQuantity,
} from './cart.js';

let toastTimer = null;

export function showToast(message) {
  const el = document.getElementById('mg-toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible');
  }, 2600);
}

function updateHeaderCounts() {
  const { totalCount } = getCartDetails();
  document.querySelectorAll('[data-cart-count]').forEach((badge) => {
    badge.textContent = String(totalCount);
  });
}

function renderCartDrawer() {
  const bodyEl = document.getElementById('cart-drawer-body');
  const subtotalEl = document.getElementById('cart-drawer-subtotal');
  const noteEl = document.getElementById('cart-drawer-shipping-note');
  const checkoutBtn = document.getElementById('cart-drawer-checkout');
  if (!bodyEl || !subtotalEl) return;

  const { items, subtotalVnd, freeThreshold } = getCartDetails();
  subtotalEl.textContent = formatVnd(subtotalVnd);

  if (noteEl) {
    if (subtotalVnd === 0) {
      noteEl.textContent = `Miễn phí vận chuyển cho đơn từ ${formatVnd(freeThreshold)}.`;
    } else if (subtotalVnd >= freeThreshold) {
      noteEl.textContent = 'Đơn hàng của bạn đã đủ điều kiện miễn phí vận chuyển.';
    } else {
      const remaining = freeThreshold - subtotalVnd;
      noteEl.textContent = `Thêm ${formatVnd(remaining)} để được miễn phí vận chuyển.`;
    }
  }

  if (checkoutBtn) {
    checkoutBtn.classList.toggle('is-disabled', items.length === 0);
    if (items.length === 0) {
      checkoutBtn.setAttribute('aria-disabled', 'true');
    } else {
      checkoutBtn.removeAttribute('aria-disabled');
    }
  }

  if (items.length === 0) {
    bodyEl.innerHTML = `
      <div class="cart-drawer__empty">
        <p>Giỏ quà của bạn đang trống.</p>
        <p style="margin-top:0.5rem;">Hãy chọn một món đồ nhỏ để bắt đầu mùa lễ.</p>
        <a class="btn btn--outline" style="margin-top:1.25rem;" href="/collections/">Khám phá sản phẩm</a>
      </div>
    `;
    return;
  }

  bodyEl.innerHTML = `
    <ul class="cart-drawer__items">
      ${items
        .map(
          (item) => `
          <li class="cart-item" data-slug="${item.slug}">
            <img class="cart-item__img" src="${item.primary_image}" alt="${item.name}" width="72" height="72">
            <div>
              <div class="cart-item__top">
                <a class="cart-item__name" href="/products/${item.slug}/">${item.name}</a>
                <button type="button" class="cart-item__remove" data-cart-remove="${item.slug}" aria-label="Xóa ${item.name}">Xóa</button>
              </div>
              <p class="cart-item__meta">${item.variant_label || item.category}</p>
              <div class="cart-item__bottom">
                <div class="qty-stepper qty-stepper--sm">
                  <button type="button" class="qty-stepper__btn" data-cart-dec="${item.slug}" aria-label="Giảm số lượng">−</button>
                  <span class="qty-stepper__value">${item.quantity}</span>
                  <button type="button" class="qty-stepper__btn" data-cart-inc="${item.slug}" aria-label="Tăng số lượng">+</button>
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

  bodyEl.querySelectorAll('[data-cart-remove]').forEach((btn) => {
    btn.addEventListener('click', () => removeFromCart(btn.dataset.cartRemove));
  });
  bodyEl.querySelectorAll('[data-cart-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.cartDec;
      const found = items.find((i) => i.slug === slug);
      if (found) updateCartQuantity(slug, found.quantity - 1);
    });
  });
  bodyEl.querySelectorAll('[data-cart-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.cartInc;
      const found = items.find((i) => i.slug === slug);
      if (found) updateCartQuantity(slug, found.quantity + 1);
    });
  });
}

export function openCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('overlay-backdrop');
  if (!drawer || !backdrop) return;
  renderCartDrawer();
  drawer.classList.add('is-open');
  backdrop.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
}

export function closeOverlays() {
  const drawer = document.getElementById('cart-drawer');
  const searchModal = document.getElementById('search-modal');
  const backdrop = document.getElementById('overlay-backdrop');
  if (drawer) {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
  }
  if (searchModal) {
    searchModal.classList.remove('is-open');
    searchModal.setAttribute('aria-hidden', 'true');
  }
  if (backdrop) {
    backdrop.classList.remove('is-open');
  }
}

function initSearchModal() {
  const searchModal = document.getElementById('search-modal');
  const backdrop = document.getElementById('overlay-backdrop');
  const input = document.getElementById('search-modal-input');
  const resultsEl = document.getElementById('search-modal-results');
  if (!searchModal || !input || !resultsEl) return;

  const renderResults = (query) => {
    const q = query.trim().toLowerCase();
    const matched = q
      ? PRODUCTS.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.short_description.toLowerCase().includes(q)
        )
      : PRODUCTS.slice(0, 4);

    if (matched.length === 0) {
      resultsEl.innerHTML = `<p style="grid-column:1/-1;color:var(--color-muted);">Không tìm thấy sản phẩm phù hợp với "${query}".</p>`;
      return;
    }

    resultsEl.innerHTML = matched
      .slice(0, 4)
      .map(
        (p) => `
        <article class="product-card">
          <a href="/products/${p.slug}/" class="product-card__media">
            <img class="product-card__img" src="${p.primary_image}" alt="${p.name}" loading="lazy" width="320" height="320">
          </a>
          <p class="product-card__category">${p.category}</p>
          <h3 class="product-card__title"><a href="/products/${p.slug}/">${p.name}</a></h3>
          <div class="product-card__footer">
            <span class="product-card__price">${formatVnd(p.price_vnd)}</span>
          </div>
        </article>
      `
      )
      .join('');
  };

  document.querySelectorAll('[data-open-search]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeOverlays();
      searchModal.classList.add('is-open');
      searchModal.setAttribute('aria-hidden', 'false');
      if (backdrop) backdrop.classList.add('is-open');
      renderResults('');
      setTimeout(() => input.focus(), 60);
    });
  });

  document.querySelectorAll('[data-close-search]').forEach((btn) => {
    btn.addEventListener('click', closeOverlays);
  });

  input.addEventListener('input', () => renderResults(input.value));
}

function initWishlistButtons() {
  const saved = new Set(getWishlist());
  document.querySelectorAll('[data-wishlist-slug]').forEach((btn) => {
    const slug = btn.dataset.wishlistSlug;
    if (saved.has(slug)) {
      btn.classList.add('is-active');
      btn.setAttribute('aria-pressed', 'true');
    }
    btn.addEventListener('click', () => {
      const added = toggleWishlist(slug);
      btn.classList.toggle('is-active', added);
      btn.setAttribute('aria-pressed', added ? 'true' : 'false');
      showToast(added ? 'Đã lưu vào danh sách yêu thích.' : 'Đã bỏ khỏi danh sách yêu thích.');
    });
  });
}

function initQuickAddButtons() {
  document.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.quickAdd;
      const result = addToCart(slug, 1);
      if (!result.ok) {
        showToast('Sản phẩm hiện tạm hết hàng.');
        return;
      }
      showToast(`Đã thêm "${result.product.name}" vào giỏ hàng.`);
      openCartDrawer();
    });
  });
}

function initNewsletterForm() {
  const form = document.getElementById('newsletter-form');
  const msg = document.getElementById('newsletter-message');
  if (!form || !msg) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const emailInput = form.querySelector('input[type="email"]');
    if (!emailInput || !emailInput.value.trim()) return;
    msg.textContent = 'Cảm ơn bạn đã đăng ký! Mã ưu đãi mùa lễ sẽ được gửi tới email của bạn.';
    form.reset();
  });
}

function initCatalogFilter() {
  const pills = document.querySelectorAll('[data-filter-category]');
  const cards = document.querySelectorAll('[data-catalog-card]');
  if (pills.length === 0 || cards.length === 0) return;

  const applyFilter = (categorySlug) => {
    pills.forEach((p) =>
      p.classList.toggle('is-active', p.dataset.filterCategory === categorySlug)
    );
    cards.forEach((card) => {
      const cardCat = card.dataset.categorySlug;
      const visible = categorySlug === 'all' || cardCat === categorySlug;
      card.hidden = !visible;
    });
  };

  const urlCat = new URLSearchParams(window.location.search).get('category');
  if (urlCat) applyFilter(urlCat);

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const cat = pill.dataset.filterCategory;
      applyFilter(cat);
    });
  });
}

function init() {
  updateHeaderCounts();
  renderCartDrawer();

  window.addEventListener('mg:cart-updated', () => {
    updateHeaderCounts();
    renderCartDrawer();
  });

  document.querySelectorAll('[data-open-cart]').forEach((btn) => {
    btn.addEventListener('click', openCartDrawer);
  });

  document.querySelectorAll('[data-close-cart], #overlay-backdrop').forEach((el) => {
    el.addEventListener('click', closeOverlays);
  });

  const mobileToggle = document.getElementById('mobile-menu-toggle');
  const mobilePanel = document.getElementById('mobile-nav-panel');
  if (mobileToggle && mobilePanel) {
    mobileToggle.addEventListener('click', () => {
      const open = mobilePanel.classList.toggle('is-open');
      mobileToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeOverlays();
  });

  initSearchModal();
  initWishlistButtons();
  initQuickAddButtons();
  initNewsletterForm();
  initCatalogFilter();
}

init();
