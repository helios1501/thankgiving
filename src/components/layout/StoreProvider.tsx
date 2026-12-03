'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PublicProduct } from '@/lib/catalog';

const CART_KEY = 'mg_cart_items_v1';
const WISHLIST_KEY = 'mg_wishlist_v1';

export interface RawCartEntry {
  slug: string;
  quantity: number;
}

export interface HydratedCartItem {
  slug: string;
  record_id: string;
  name: string;
  category: string;
  variant_label: string;
  price_vnd: number;
  stock_quantity: number;
  primary_image: string;
  quantity: number;
  line_total_vnd: number;
}

interface StoreConfig {
  freeShippingThresholdVnd: number;
  standardShippingFeeVnd: number;
  contactEmail: string;
  supportHours: string;
  brandName: string;
  brandTagline: string;
  announcementText: string;
  footerDescription: string;
}

interface StoreContextValue {
  products: PublicProduct[];
  config: StoreConfig;
  items: HydratedCartItem[];
  totalCount: number;
  subtotalVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  wishlist: string[];
  isCartOpen: boolean;
  isSearchOpen: boolean;
  toastMessage: string;
  openCart: () => void;
  closeOverlays: () => void;
  openSearch: () => void;
  addToCart: (slug: string, quantity?: number) => { ok: boolean; product?: PublicProduct };
  updateQuantity: (slug: string, quantity: number) => void;
  removeFromCart: (slug: string) => void;
  clearCart: () => void;
  toggleWishlist: (slug: string) => void;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function formatVnd(amount: number): string {
  return `${(Number(amount) || 0).toLocaleString('vi-VN')}đ`;
}

export function StoreProvider({
  children,
  products,
  config,
}: {
  children: React.ReactNode;
  products: PublicProduct[];
  config: StoreConfig;
}) {
  const [rawCart, setRawCart] = useState<RawCartEntry[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    try {
      const savedCart = window.localStorage.getItem(CART_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) {
          setRawCart(
            parsed.filter((i) => i && typeof i.slug === 'string' && Number(i.quantity) > 0)
          );
        }
      }
      const savedWishlist = window.localStorage.getItem(WISHLIST_KEY);
      if (savedWishlist) {
        const parsedW = JSON.parse(savedWishlist);
        if (Array.isArray(parsedW)) setWishlist(parsedW);
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  const persistCart = useCallback((next: RawCartEntry[]) => {
    setRawCart(next);
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(''), 2600);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const items = useMemo<HydratedCartItem[]>(() => {
    const productMap = new Map(products.map((p) => [p.slug, p]));
    const list: HydratedCartItem[] = [];
    for (const entry of rawCart) {
      const p = productMap.get(entry.slug);
      if (!p || p.stock_quantity <= 0) continue;
      const qty = Math.min(Math.floor(entry.quantity), p.stock_quantity);
      if (qty <= 0) continue;
      list.push({
        slug: p.slug,
        record_id: p.record_id,
        name: p.name,
        category: p.category,
        variant_label: p.variant_label,
        price_vnd: p.price_vnd,
        stock_quantity: p.stock_quantity,
        primary_image: p.primary_image,
        quantity: qty,
        line_total_vnd: p.price_vnd * qty,
      });
    }
    return list;
  }, [rawCart, products]);

  const totalCount = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const subtotalVnd = useMemo(() => items.reduce((s, i) => s + i.line_total_vnd, 0), [items]);
  const shippingFeeVnd =
    items.length === 0
      ? 0
      : subtotalVnd >= config.freeShippingThresholdVnd
      ? 0
      : config.standardShippingFeeVnd;
  const totalVnd = subtotalVnd + shippingFeeVnd;

  const addToCart = useCallback(
    (slug: string, quantity = 1) => {
      const product = products.find((p) => p.slug === slug);
      if (!product || product.stock_quantity <= 0) {
        showToast('Sản phẩm hiện tạm hết hàng.');
        return { ok: false };
      }
      const addQty = Math.max(1, Math.floor(quantity));
      const existing = rawCart.find((i) => i.slug === slug);
      const next = existing
        ? rawCart.map((i) =>
            i.slug === slug
              ? { ...i, quantity: Math.min(i.quantity + addQty, product.stock_quantity) }
              : i
          )
        : [...rawCart, { slug, quantity: Math.min(addQty, product.stock_quantity) }];
      persistCart(next);
      showToast(`Đã thêm "${product.name}" vào giỏ hàng.`);
      setIsSearchOpen(false);
      setIsCartOpen(true);
      return { ok: true, product };
    },
    [products, rawCart, persistCart, showToast]
  );

  const updateQuantity = useCallback(
    (slug: string, quantity: number) => {
      const qty = Math.floor(quantity);
      if (qty <= 0) {
        persistCart(rawCart.filter((i) => i.slug !== slug));
        return;
      }
      const product = products.find((p) => p.slug === slug);
      const maxStock = product ? product.stock_quantity : qty;
      persistCart(
        rawCart.map((i) =>
          i.slug === slug ? { ...i, quantity: Math.min(qty, maxStock) } : i
        )
      );
    },
    [rawCart, products, persistCart]
  );

  const removeFromCart = useCallback(
    (slug: string) => {
      persistCart(rawCart.filter((i) => i.slug !== slug));
    },
    [rawCart, persistCart]
  );

  const clearCart = useCallback(() => {
    persistCart([]);
  }, [persistCart]);

  const toggleWishlist = useCallback(
    (slug: string) => {
      const set = new Set(wishlist);
      let added = false;
      if (set.has(slug)) set.delete(slug);
      else {
        set.add(slug);
        added = true;
      }
      const next = [...set];
      setWishlist(next);
      try {
        window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      showToast(added ? 'Đã lưu vào danh sách yêu thích.' : 'Đã bỏ khỏi danh sách yêu thích.');
    },
    [wishlist, showToast]
  );

  const closeOverlays = useCallback(() => {
    setIsCartOpen(false);
    setIsSearchOpen(false);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeOverlays();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeOverlays]);

  return (
    <StoreContext.Provider
      value={{
        products,
        config,
        items,
        totalCount,
        subtotalVnd,
        shippingFeeVnd,
        totalVnd,
        wishlist,
        isCartOpen,
        isSearchOpen,
        toastMessage,
        openCart: () => {
          setIsSearchOpen(false);
          setIsCartOpen(true);
        },
        closeOverlays,
        openSearch: () => {
          setIsCartOpen(false);
          setIsSearchOpen(true);
        },
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        toggleWishlist,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
