'use client';

import React, { useState } from 'react';
import type { PublicProduct } from '@/lib/catalog';
import { formatVnd, useStore } from '@/components/layout/StoreProvider';

export function ProductDetailClient({
  product,
  shippingPolicy,
  collectionEyebrow,
}: {
  product: PublicProduct;
  shippingPolicy: string;
  collectionEyebrow: string;
}) {
  const { addToCart } = useStore();
  const gallery =
    product.gallery_images.length > 0 ? product.gallery_images : [product.primary_image];
  const [activeIdx, setActiveIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [shippingOpen, setShippingOpen] = useState(false);

  const inStock = product.stock_quantity > 0;
  const maxStock = Math.max(1, product.stock_quantity);

  return (
    <section className="pdp-grid" aria-label="Chi tiết sản phẩm">
      <div>
        <div className="pdp-gallery__main">
          <img
            src={gallery[activeIdx] || product.primary_image}
            alt={product.name}
            width={900}
            height={900}
          />
          <span className="pdp-gallery__badge">ĐƯỢC YÊU THÍCH</span>
        </div>
        <div className="pdp-gallery__thumbs" role="group" aria-label="Hình ảnh thu nhỏ của sản phẩm">
          {gallery.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              className={`pdp-thumb${idx === activeIdx ? ' is-active' : ''}`}
              aria-pressed={idx === activeIdx}
              aria-label={`Xem ảnh ${idx + 1}`}
              onClick={() => setActiveIdx(idx)}
            >
              <img src={img} alt={`${product.name} thu nhỏ ${idx + 1}`} width={82} height={82} />
            </button>
          ))}
        </div>
        <p className="pdp-gallery__caption">Hình ảnh mang tính gợi ý phối trang trí.</p>
      </div>

      <div>
        <p className="eyebrow">{collectionEyebrow}</p>
        <h1 className="pdp-info__title">{product.name}</h1>
        <div className="pdp-rating">
          <span className="pdp-rating__stars" aria-label="Đánh giá 4.9 trên 5 sao">
            ★★★★★
          </span>
          <span>4.9 · 48 đánh giá</span>
        </div>

        <div className="pdp-price-row">
          <span className="pdp-price">{formatVnd(product.price_vnd)}</span>
          {product.compare_at_price_vnd > product.price_vnd && (
            <span className="pdp-compare">{formatVnd(product.compare_at_price_vnd)}</span>
          )}
        </div>

        <p className="pdp-short-desc">{product.short_description}</p>

        <div className="pdp-variant">
          <span className="pdp-variant__label">Kích thước</span>
          <span className="pdp-variant__chip">{product.variant_label || 'Tiêu chuẩn'}</span>
        </div>

        <p className="pdp-stock">
          <span
            className={`pdp-stock__dot${inStock ? '' : ' pdp-stock__dot--out'}`}
            aria-hidden="true"
          />
          <span>
            {inStock ? 'Còn hàng · Sẵn sàng gửi yêu thương' : 'Tạm hết hàng'}
          </span>
        </p>

        <div className="pdp-actions">
          <div className="qty-stepper" aria-label="Chọn số lượng">
            <button
              type="button"
              className="qty-stepper__btn"
              aria-label="Giảm số lượng"
              disabled={qty <= 1}
              onClick={() => setQty((q) => Math.max(1, q - 1))}
            >
              −
            </button>
            <span className="qty-stepper__value">{qty}</span>
            <button
              type="button"
              className="qty-stepper__btn"
              aria-label="Tăng số lượng"
              disabled={qty >= maxStock}
              onClick={() => setQty((q) => Math.min(maxStock, q + 1))}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!inStock}
            onClick={() => addToCart(product.slug, qty)}
          >
            <span>Thêm vào giỏ hàng</span>
            <span aria-hidden="true">↗</span>
          </button>
        </div>

        <p className="pdp-trust">✓ Gói quà miễn phí · Đổi trả trong 7 ngày</p>

        <div className="pdp-accordions">
          <div className="accordion-item">
            <button
              type="button"
              className="accordion-trigger"
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((v) => !v)}
            >
              <span>Chi tiết sản phẩm</span>
              <span aria-hidden="true">{detailsOpen ? '−' : '+'}</span>
            </button>
            {detailsOpen && (
              <div className="accordion-panel">
                <p>{product.description}</p>
              </div>
            )}
          </div>

          <div className="accordion-item" id="shipping-accordion">
            <button
              type="button"
              className="accordion-trigger"
              aria-expanded={shippingOpen}
              onClick={() => setShippingOpen((v) => !v)}
            >
              <span>Giao hàng &amp; đổi trả</span>
              <span aria-hidden="true">{shippingOpen ? '−' : '+'}</span>
            </button>
            {shippingOpen && (
              <div className="accordion-panel">
                <p>{shippingPolicy}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
