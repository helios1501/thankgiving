'use client';

import Link from 'next/link';
import React from 'react';
import { formatVnd, useStore } from '@/components/layout/StoreProvider';

export default function CartPage() {
  const { items, subtotalVnd, shippingFeeVnd, totalVnd, updateQuantity, removeFromCart } =
    useStore();

  return (
    <main id="main-content">
      <div className="container">
        <div className="page-banner">
          <p className="eyebrow">Bước 01 / 03</p>
          <h1 className="page-banner__title">Giỏ quà của bạn</h1>
        </div>

        <div className="cart-page-grid">
          <div>
            {items.length === 0 ? (
              <div className="empty-state-box">
                <p className="heading-serif" style={{ fontSize: '1.5rem' }}>
                  Giỏ hàng của bạn đang trống
                </p>
                <p style={{ marginTop: '0.5rem', color: 'var(--color-muted)' }}>
                  Khám phá các món đồ trang trí Giáng sinh, Thanksgiving và quà tặng ấm áp.
                </p>
                <Link href="/collections" className="btn btn--primary" style={{ marginTop: '1.5rem' }}>
                  Khám phá sản phẩm ↗
                </Link>
              </div>
            ) : (
              <ul className="cart-drawer__items">
                {items.map((item) => (
                  <li className="cart-item" style={{ gridTemplateColumns: '96px 1fr' }} key={item.slug}>
                    <img
                      className="cart-item__img"
                      style={{ width: '96px', height: '96px' }}
                      src={item.primary_image}
                      alt={item.name}
                      width={96}
                      height={96}
                    />
                    <div>
                      <div className="cart-item__top">
                        <Link
                          className="cart-item__name"
                          style={{ fontSize: '1.3rem' }}
                          href={`/products/${item.slug}`}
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
                      <p className="cart-item__meta">
                        {item.variant_label || item.category} · Đơn giá {formatVnd(item.price_vnd)}
                      </p>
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

          <aside className="summary-box">
            <h2 className="summary-box__title">Tóm tắt tạm tính</h2>
            <div className="summary-totals" style={{ marginTop: '1.25rem' }}>
              <div className="summary-row">
                <span>Tạm tính</span>
                <span>{formatVnd(subtotalVnd)}</span>
              </div>
              <div className="summary-row">
                <span>Phí vận chuyển</span>
                <span>
                  {items.length === 0
                    ? '0đ'
                    : shippingFeeVnd === 0
                    ? 'Miễn phí'
                    : formatVnd(shippingFeeVnd)}
                </span>
              </div>
            </div>
            <div className="summary-total">
              <span className="summary-total__label">Tổng tạm tính</span>
              <span className="summary-total__value">{formatVnd(totalVnd)}</span>
            </div>
            <Link
              href="/checkout"
              className="btn btn--primary btn--full"
              style={{
                marginTop: '1.25rem',
                pointerEvents: items.length === 0 ? 'none' : undefined,
                opacity: items.length === 0 ? 0.5 : 1,
              }}
            >
              Tiến hành thanh toán ↗
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
