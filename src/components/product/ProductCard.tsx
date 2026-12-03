'use client';

import Link from 'next/link';
import React from 'react';
import type { PublicProduct } from '@/lib/catalog';
import { formatVnd, useStore } from '@/components/layout/StoreProvider';

export function ProductCard({ product }: { product: PublicProduct }) {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const isSaved = wishlist.includes(product.slug);

  return (
    <article className="product-card">
      <div className="product-card__media">
        <Link href={`/products/${product.slug}`}>
          <img
            className="product-card__img"
            src={product.primary_image}
            alt={product.name}
            loading="lazy"
            width={600}
            height={600}
          />
        </Link>
        {product.badge && <span className="product-card__badge">{product.badge}</span>}
        <button
          type="button"
          className={`product-card__wishlist${isSaved ? ' is-active' : ''}`}
          aria-label={`Lưu ${product.name} vào yêu thích`}
          aria-pressed={isSaved}
          onClick={() => toggleWishlist(product.slug)}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill={isSaved ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M12 20.5s-7.5-4.8-9.3-9.3A5.3 5.3 0 0 1 12 6.7a5.3 5.3 0 0 1 9.3 4.5c-1.8 4.5-9.3 9.3-9.3 9.3Z" />
          </svg>
        </button>
      </div>

      <p className="product-card__category">{product.category}</p>
      <h3 className="product-card__title">
        <Link href={`/products/${product.slug}`}>{product.name}</Link>
      </h3>
      <div className="product-card__footer">
        <div>
          <span className="product-card__price">{formatVnd(product.price_vnd)}</span>
          {product.compare_at_price_vnd > product.price_vnd && (
            <span className="product-card__compare">
              {formatVnd(product.compare_at_price_vnd)}
            </span>
          )}
        </div>
        <button
          type="button"
          className="product-card__quick-add"
          aria-label={`Thêm ${product.name} vào giỏ hàng`}
          onClick={() => addToCart(product.slug, 1)}
        >
          +
        </button>
      </div>
    </article>
  );
}
