import { PRODUCTS, STORE_CONFIG } from './catalog-data.js';

const CART_STORAGE_KEY = 'mg_cart_items_v1';
const WISHLIST_STORAGE_KEY = 'mg_wishlist_v1';

export function formatVnd(amount) {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('vi-VN')}đ`;
}

export function getProductBySlug(slug) {
  return PRODUCTS.find((p) => p.slug === slug) || null;
}

/**
 * Reads cart from localStorage. Stores only { slug, quantity }.
 * @returns {{ slug: string, quantity: number }[]}
 */
export function readRawCart() {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.slug === 'string' && Number(item.quantity) > 0)
      .map((item) => ({
        slug: item.slug,
        quantity: Math.floor(Number(item.quantity)),
      }));
  } catch {
    return [];
  }
}

export function writeRawCart(items) {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('mg:cart-updated'));
}

/**
 * Hydrates cart items with public catalog metadata from CSV build output.
 */
export function getCartDetails() {
  const raw = readRawCart();
  const items = [];
  const unavailable = [];

  for (const entry of raw) {
    const product = getProductBySlug(entry.slug);
    if (!product || product.stock_quantity <= 0) {
      unavailable.push(entry.slug);
      continue;
    }
    const clampedQty = Math.min(entry.quantity, product.stock_quantity);
    items.push({
      slug: product.slug,
      record_id: product.record_id,
      name: product.name,
      category: product.category,
      variant_label: product.variant_label,
      price_vnd: product.price_vnd,
      stock_quantity: product.stock_quantity,
      primary_image: product.primary_image,
      quantity: clampedQty,
      line_total_vnd: product.price_vnd * clampedQty,
    });
  }

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalVnd = items.reduce((sum, item) => sum + item.line_total_vnd, 0);
  const freeThreshold = STORE_CONFIG.free_shipping_threshold_vnd;
  const standardFee = STORE_CONFIG.standard_shipping_fee_vnd;
  const shippingFeeVnd =
    items.length === 0 ? 0 : subtotalVnd >= freeThreshold ? 0 : standardFee;

  return {
    items,
    unavailable,
    totalCount,
    subtotalVnd,
    shippingFeeVnd,
    freeThreshold,
    totalVnd: subtotalVnd + shippingFeeVnd,
  };
}

export function addToCart(slug, quantity = 1) {
  const product = getProductBySlug(slug);
  if (!product || product.stock_quantity <= 0) {
    return { ok: false, reason: 'OUT_OF_STOCK' };
  }
  const addQty = Math.max(1, Math.floor(Number(quantity) || 1));
  const raw = readRawCart();
  const existing = raw.find((item) => item.slug === slug);

  if (existing) {
    existing.quantity = Math.min(existing.quantity + addQty, product.stock_quantity);
  } else {
    raw.push({
      slug,
      quantity: Math.min(addQty, product.stock_quantity),
    });
  }

  writeRawCart(raw);
  return { ok: true, product };
}

export function updateCartQuantity(slug, nextQuantity) {
  const qty = Math.floor(Number(nextQuantity) || 0);
  if (qty <= 0) {
    removeFromCart(slug);
    return;
  }
  const product = getProductBySlug(slug);
  const maxQty = product ? product.stock_quantity : qty;
  const raw = readRawCart().map((item) =>
    item.slug === slug ? { ...item, quantity: Math.min(qty, maxQty) } : item
  );
  writeRawCart(raw);
}

export function removeFromCart(slug) {
  const raw = readRawCart().filter((item) => item.slug !== slug);
  writeRawCart(raw);
}

export function clearCart() {
  writeRawCart([]);
}

export function getWishlist() {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleWishlist(slug) {
  const list = new Set(getWishlist());
  let added = false;
  if (list.has(slug)) {
    list.delete(slug);
  } else {
    list.add(slug);
    added = true;
  }
  window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify([...list]));
  return added;
}
