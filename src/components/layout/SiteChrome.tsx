'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useMemo, useState } from 'react';
import { formatVnd, useStore } from './StoreProvider';

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isCompactFooter = pathname.startsWith('/checkout') || pathname.startsWith('/payment');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const {
    config,
    products,
    items,
    totalCount,
    subtotalVnd,
    isCartOpen,
    isSearchOpen,
    toastMessage,
    openCart,
    openSearch,
    closeOverlays,
    updateQuantity,
    removeFromCart,
  } = useStore();

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.short_description.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [products, searchQuery]);

  const remainingForFreeShip = Math.max(0, config.freeShippingThresholdVnd - subtotalVnd);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Chuyển đến nội dung chính
      </a>
      <div className="announcement-bar">{config.announcementText}</div>
      <header className="site-header">
        <div className="container site-header__inner">
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            aria-label="Mở menu điều hướng"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>

          <Link href="/" className="brand-lockup" aria-label={config.brandName}>
            <span className="brand-lockup__name">{config.brandName}</span>
            <span className="brand-lockup__tagline">{config.brandTagline}</span>
          </Link>

          <nav className="site-nav" aria-label="Điều hướng chính">
            <Link className="site-nav__link" href="/collections?category=giang-sinh">
              Giáng sinh
            </Link>
            <Link className="site-nav__link" href="/collections?category=thanksgiving">
              Thanksgiving
            </Link>
            <Link className="site-nav__link" href="/collections?category=qua-tang">
              Quà tặng
            </Link>
            <Link className="site-nav__link" href="/#brand-story">
              Câu chuyện
            </Link>
          </nav>

          <div className="header-actions">
            <button type="button" className="icon-btn" aria-label="Tìm kiếm sản phẩm" onClick={openSearch}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>
            <Link href="/cart" className="icon-btn" aria-label="Xem giỏ hàng">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
            </Link>
            <button type="button" className="icon-btn" aria-label="Mở giỏ hàng" onClick={openCart}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M6 7h12l1 13H5L6 7Z" />
                <path d="M9 7a3 3 0 0 1 6 0" />
              </svg>
              <span className="cart-trigger__count">{totalCount}</span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="mobile-nav-panel">
            <ul className="mobile-nav-panel__list">
              <li>
                <Link href="/collections?category=giang-sinh" onClick={() => setMobileMenuOpen(false)}>
                  Giáng sinh
                </Link>
              </li>
              <li>
                <Link href="/collections?category=thanksgiving" onClick={() => setMobileMenuOpen(false)}>
                  Thanksgiving
                </Link>
              </li>
              <li>
                <Link href="/collections?category=qua-tang" onClick={() => setMobileMenuOpen(false)}>
                  Quà tặng
                </Link>
              </li>
              <li>
                <Link href="/#brand-story" onClick={() => setMobileMenuOpen(false)}>
                  Câu chuyện
                </Link>
              </li>
            </ul>
          </div>
        )}
      </header>

      {children}

      {isCompactFooter ? (
        <footer className="site-footer site-footer--compact">
          <div className="container">
            <div className="site-footer__compact-grid">
              <div>
                <p className="site-footer__brand">{config.brandName}</p>
                <p className="site-footer__desc">{config.footerDescription}</p>
                <p className="site-footer__copyright-standalone">© 2025 Merry &amp; Gather</p>
              </div>
              <div className="site-footer__compact-meta">
                <p>
                  Cần giúp đỡ? <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a>
                </p>
                <p className="site-footer__compact-sub">
                  Bảo mật thông tin · Giao hàng tận tâm · Đổi trả trong 7 ngày
                </p>
              </div>
            </div>
          </div>
        </footer>
      ) : (
        <footer className="site-footer">
          <div className="container">
            <div className="site-footer__grid">
              <div>
                <p className="site-footer__brand">{config.brandName}</p>
                <p className="site-footer__desc">{config.footerDescription}</p>
              </div>
              <div>
                <h3 className="site-footer__heading">Khám phá</h3>
                <ul className="site-footer__links">
                  <li>
                    <Link href="/collections?category=giang-sinh">Giáng sinh</Link>
                  </li>
                  <li>
                    <Link href="/collections?category=thanksgiving">Thanksgiving</Link>
                  </li>
                  <li>
                    <Link href="/collections?category=qua-tang">Quà tặng &amp; thiệp</Link>
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="site-footer__heading">Chăm sóc khách hàng</h3>
                <ul className="site-footer__links">
                  <li>
                    <Link href="/products/vong-nguyet-que-evergreen#shipping-accordion">
                      Giao hàng &amp; đổi trả
                    </Link>
                  </li>
                  <li>
                    <Link href="/checkout">Hướng dẫn mua hàng</Link>
                  </li>
                  <li>
                    <a href={`mailto:${config.contactEmail}`}>Liên hệ với chúng tôi</a>
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="site-footer__heading">Giữ kết nối</h3>
                <ul className="site-footer__links">
                  <li>
                    <a href="#newsletter-section">Instagram ↗</a>
                  </li>
                  <li>
                    <a href="#newsletter-section">Pinterest ↗</a>
                  </li>
                  <li>
                    <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a>
                  </li>
                </ul>
              </div>
            </div>
            <div className="site-footer__bottom">
              <p>© 2025 Merry &amp; Gather. Mỗi mùa lễ, một câu chuyện.</p>
              <div className="site-footer__legal">
                <Link href="/checkout">Quyền riêng tư</Link>
                <span>·</span>
                <Link href="/checkout">Điều khoản</Link>
              </div>
            </div>
          </div>
        </footer>
      )}

      {(isCartOpen || isSearchOpen) && (
        <div className="overlay-backdrop" aria-hidden="true" onClick={closeOverlays} />
      )}

      {isCartOpen && (
        <aside className="cart-drawer" aria-label="Giỏ quà của bạn">
          <div className="cart-drawer__header">
            <h2 className="cart-drawer__title">Giỏ quà của bạn</h2>
            <button type="button" className="icon-btn" aria-label="Đóng giỏ hàng" onClick={closeOverlays}>
              ✕
            </button>
          </div>
          <div className="cart-drawer__body">
            {items.length === 0 ? (
              <div className="cart-drawer__empty">
                <p>Giỏ quà của bạn đang trống.</p>
                <p style={{ marginTop: '0.5rem' }}>Hãy chọn một món đồ nhỏ để bắt đầu mùa lễ.</p>
                <Link
                  className="btn btn--outline"
                  style={{ marginTop: '1.25rem' }}
                  href="/collections"
                  onClick={closeOverlays}
                >
                  Khám phá sản phẩm
                </Link>
              </div>
            ) : (
              <ul className="cart-drawer__items">
                {items.map((item) => (
                  <li className="cart-item" key={item.slug}>
                    <img
                      className="cart-item__img"
                      src={item.primary_image}
                      alt={item.name}
                      width={72}
                      height={72}
                    />
                    <div>
                      <div className="cart-item__top">
                        <Link
                          className="cart-item__name"
                          href={`/products/${item.slug}`}
                          onClick={closeOverlays}
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          className="cart-item__remove"
                          onClick={() => removeFromCart(item.slug)}
                        >
                          Xóa
                        </button>
                      </div>
                      <p className="cart-item__meta">{item.variant_label || item.category}</p>
                      <div className="cart-item__bottom">
                        <div className="qty-stepper qty-stepper--sm">
                          <button
                            type="button"
                            className="qty-stepper__btn"
                            aria-label="Giảm số lượng"
                            onClick={() => updateQuantity(item.slug, item.quantity - 1)}
                          >
                            −
                          </button>
                          <span className="qty-stepper__value">{item.quantity}</span>
                          <button
                            type="button"
                            className="qty-stepper__btn"
                            aria-label="Tăng số lượng"
                            onClick={() => updateQuantity(item.slug, item.quantity + 1)}
                          >
                            +
                          </button>
                        </div>
                        <span className="cart-item__price">{formatVnd(item.line_total_vnd)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="cart-drawer__footer">
            <p className="cart-drawer__shipping-note">
              {subtotalVnd === 0
                ? `Miễn phí vận chuyển cho đơn từ ${formatVnd(config.freeShippingThresholdVnd)}.`
                : remainingForFreeShip === 0
                ? 'Đơn hàng của bạn đã đủ điều kiện miễn phí vận chuyển.'
                : `Thêm ${formatVnd(remainingForFreeShip)} để được miễn phí vận chuyển.`}
            </p>
            <div className="cart-drawer__subtotal">
              <span>Tạm tính</span>
              <span className="cart-drawer__subtotal-val">{formatVnd(subtotalVnd)}</span>
            </div>
            <div className="cart-drawer__actions">
              <Link href="/checkout" className="btn btn--primary btn--full" onClick={closeOverlays}>
                Thanh toán ↗
              </Link>
              <Link href="/cart" className="btn btn--outline btn--full" onClick={closeOverlays}>
                Xem chi tiết giỏ hàng
              </Link>
            </div>
          </div>
        </aside>
      )}

      {isSearchOpen && (
        <div className="search-modal" aria-label="Tìm kiếm sản phẩm">
          <div className="container">
            <div className="search-modal__bar">
              <label htmlFor="search-modal-input" className="sr-only">
                Tìm sản phẩm
              </label>
              <input
                id="search-modal-input"
                className="search-modal__input"
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm vòng nguyệt quế, nến thơm, hộp quà..."
              />
              <button type="button" className="icon-btn" aria-label="Đóng tìm kiếm" onClick={closeOverlays}>
                ✕
              </button>
            </div>
            <div className="search-modal__results">
              {searchResults.length === 0 ? (
                <p style={{ gridColumn: '1 / -1', color: 'var(--color-muted)' }}>
                  Không tìm thấy sản phẩm phù hợp với &quot;{searchQuery}&quot;.
                </p>
              ) : (
                searchResults.map((p) => (
                  <article className="product-card" key={p.slug}>
                    <Link
                      href={`/products/${p.slug}`}
                      className="product-card__media"
                      onClick={closeOverlays}
                    >
                      <img
                        className="product-card__img"
                        src={p.primary_image}
                        alt={p.name}
                        width={320}
                        height={320}
                      />
                    </Link>
                    <p className="product-card__category">{p.category}</p>
                    <h3 className="product-card__title">
                      <Link href={`/products/${p.slug}`} onClick={closeOverlays}>
                        {p.name}
                      </Link>
                    </h3>
                    <div className="product-card__footer">
                      <span className="product-card__price">{formatVnd(p.price_vnd)}</span>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </>
  );
}
