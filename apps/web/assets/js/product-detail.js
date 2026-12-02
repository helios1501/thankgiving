import { addToCart } from './cart.js';
import { openCartDrawer, showToast } from './main.js';

function initGallery() {
  const mainImg = document.getElementById('pdp-main-image');
  const thumbs = document.querySelectorAll('[data-pdp-thumb]');
  if (!mainImg || thumbs.length === 0) return;

  thumbs.forEach((thumb) => {
    thumb.addEventListener('click', () => {
      const nextSrc = thumb.dataset.pdpThumb;
      const nextAlt = thumb.dataset.pdpAlt || mainImg.alt;
      mainImg.src = nextSrc;
      mainImg.alt = nextAlt;

      thumbs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-pressed', 'false');
      });
      thumb.classList.add('is-active');
      thumb.setAttribute('aria-pressed', 'true');
    });
  });
}

function initAccordions() {
  document.querySelectorAll('[data-accordion-trigger]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const panelId = trigger.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      if (!panel) return;

      const expanded = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      panel.hidden = expanded;

      const symbol = trigger.querySelector('[data-accordion-symbol]');
      if (symbol) symbol.textContent = expanded ? '+' : '−';
    });
  });
}

function initPurchaseControls() {
  const addBtn = document.getElementById('pdp-add-to-cart');
  const qtyValueEl = document.getElementById('pdp-qty-value');
  const decBtn = document.getElementById('pdp-qty-dec');
  const incBtn = document.getElementById('pdp-qty-inc');
  if (!addBtn || !qtyValueEl) return;

  const slug = addBtn.dataset.productSlug;
  const maxStock = Math.max(1, Number(addBtn.dataset.maxStock || 1));
  let qty = 1;

  const sync = () => {
    qtyValueEl.textContent = String(qty);
    if (decBtn) decBtn.disabled = qty <= 1;
    if (incBtn) incBtn.disabled = qty >= maxStock;
  };

  if (decBtn) {
    decBtn.addEventListener('click', () => {
      if (qty > 1) {
        qty -= 1;
        sync();
      }
    });
  }

  if (incBtn) {
    incBtn.addEventListener('click', () => {
      if (qty < maxStock) {
        qty += 1;
        sync();
      }
    });
  }

  addBtn.addEventListener('click', () => {
    const result = addToCart(slug, qty);
    if (!result.ok) {
      showToast('Sản phẩm hiện tạm hết hàng.');
      return;
    }
    showToast(`Đã thêm ${qty} × "${result.product.name}" vào giỏ hàng.`);
    openCartDrawer();
  });

  sync();
}

initGallery();
initAccordions();
initPurchaseControls();
