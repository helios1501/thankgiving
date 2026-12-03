'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { QrOrderInfo, QrPaymentView } from '@/components/checkout/QrPaymentModal';
import { formatVnd, useStore } from '@/components/layout/StoreProvider';

const WARDS_BY_PROVINCE: Record<string, string[]> = {
  'TP. Hồ Chí Minh': [
    'Phường Bến Nghé',
    'Phường Bến Thành',
    'Phường Thảo Điền',
    'Phường Phú Mỹ Hưng',
  ],
  'Hà Nội': ['Phường Tràng Tiền', 'Phường Hàng Bài', 'Phường Quảng An', 'Phường Trung Hòa'],
  'Đà Nẵng': ['Phường Hải Châu I', 'Phường Thạch Thang', 'Phường An Hải Bắc', 'Phường Mỹ An'],
  'Tỉnh/Thành khác': ['Phường Trung tâm', 'Xã/Phường khác'],
};

export default function CheckoutPage() {
  const {
    items,
    totalCount,
    subtotalVnd,
    shippingFeeVnd,
    config,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useStore();

  const [email, setEmail] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [province, setProvince] = useState('');
  const [ward, setWard] = useState('');
  const [address, setAddress] = useState('');
  const [giftWrap, setGiftWrap] = useState(true);
  const [giftNote, setGiftNote] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoMsg, setPromoMsg] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [modalOrder, setModalOrder] = useState<QrOrderInfo | null>(null);

  const discountVnd = promoApplied && subtotalVnd > 0 ? Math.round(subtotalVnd * 0.1) : 0;
  const finalTotal = Math.max(0, subtotalVnd - discountVnd + shippingFeeVnd);
  const wards = WARDS_BY_PROVINCE[province] || [];

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoApplied(false);
      setPromoMsg('Vui lòng nhập mã ưu đãi.');
      return;
    }
    if (code === 'MERRY10') {
      setPromoApplied(true);
      setPromoMsg('Đã áp dụng ưu đãi 10% (máy chủ sẽ xác thực lại khi đặt hàng).');
    } else {
      setPromoApplied(false);
      setPromoMsg('Mã ưu đãi chưa hợp lệ.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    const nextErrors: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Vui lòng nhập email hợp lệ.';
    }
    if (customerName.trim().length < 2) {
      nextErrors.customerName = 'Vui lòng nhập họ và tên người nhận.';
    }
    if (!/^(0|\+84)\d{9,10}$/.test(customerPhone.replace(/\s+/g, ''))) {
      nextErrors.customerPhone = 'Số điện thoại Việt Nam chưa đúng định dạng.';
    }
    if (!province) {
      nextErrors.province = 'Vui lòng chọn tỉnh / thành phố.';
    }
    if (!ward) {
      nextErrors.ward = 'Vui lòng chọn phường / xã.';
    }
    if (address.trim().length < 5) {
      nextErrors.address = 'Vui lòng nhập địa chỉ cụ thể.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setSubmitError('');

    try {
      const res = await fetch('/api/v1/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ slug: i.slug, quantity: i.quantity })),
          email: email.trim(),
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          shippingAddress: `${address.trim()}, ${ward}, ${province}`,
          paymentMethod: 'SEPAY',
          giftWrap,
          giftNote: giftNote.trim(),
          promoCode: promoApplied ? promoInput.trim().toUpperCase() : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tạo đơn hàng.');
      }

      setModalOrder(data);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi đặt hàng.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main id="main-content">
      <div className="container">
        <div className="checkout-hero">
          <p className="eyebrow">Hoàn tất món quà của bạn</p>
          <h1 className="checkout-hero__title">Một chút nữa, mùa lễ sẽ đến nhà.</h1>
          <div className="checkout-stepper-bar">
            <nav className="checkout-stepper" aria-label="Tiến trình đặt hàng">
              <Link href="/cart">Giỏ hàng</Link>
              <span aria-hidden="true">/</span>
              <span className="checkout-stepper__active">Thông tin &amp; thanh toán</span>
              <span aria-hidden="true">/</span>
              <span>Hoàn tất</span>
            </nav>
            <span>✓ Thanh toán an toàn &amp; bảo mật</span>
          </div>
        </div>

        <form className="checkout-grid" onSubmit={handleSubmit} noValidate>
          <div>
            <section className="checkout-section" aria-labelledby="step-contact">
              <div className="checkout-section__head">
                <h2 className="checkout-section__title" id="step-contact">
                  <span className="checkout-section__num">01</span>
                  <span>Thông tin liên hệ</span>
                </h2>
                <span className="checkout-section__note">Đặt hàng nhanh không cần tài khoản</span>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="checkout-email">
                  Email *
                </label>
                <input
                  className={`form-input${errors.email ? ' is-invalid' : ''}`}
                  id="checkout-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@email.com"
                />
                <span className="form-error">{errors.email || ''}</span>
              </div>
            </section>

            <section className="checkout-section" aria-labelledby="step-shipping">
              <div className="checkout-section__head">
                <h2 className="checkout-section__title" id="step-shipping">
                  <span className="checkout-section__num">02</span>
                  <span>Địa chỉ nhận hàng</span>
                </h2>
              </div>
              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="checkout-name">
                    Họ và tên *
                  </label>
                  <input
                    className={`form-input${errors.customerName ? ' is-invalid' : ''}`}
                    id="checkout-name"
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Tên người nhận"
                  />
                  <span className="form-error">{errors.customerName || ''}</span>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="checkout-phone">
                    Số điện thoại *
                  </label>
                  <input
                    className={`form-input${errors.customerPhone ? ' is-invalid' : ''}`}
                    id="checkout-phone"
                    type="tel"
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Số điện thoại liên hệ"
                  />
                  <span className="form-error">{errors.customerPhone || ''}</span>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="checkout-province">
                    Tỉnh / Thành phố *
                  </label>
                  <select
                    className={`form-select${errors.province ? ' is-invalid' : ''}`}
                    id="checkout-province"
                    value={province}
                    onChange={(e) => {
                      setProvince(e.target.value);
                      setWard('');
                    }}
                  >
                    <option value="">Chọn tỉnh / thành phố</option>
                    {Object.keys(WARDS_BY_PROVINCE).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <span className="form-error">{errors.province || ''}</span>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="checkout-ward">
                    Phường / Xã *
                  </label>
                  <select
                    className={`form-select${errors.ward ? ' is-invalid' : ''}`}
                    id="checkout-ward"
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                  >
                    <option value="">Chọn phường / xã</option>
                    {wards.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                  <span className="form-error">{errors.ward || ''}</span>
                </div>

                <div className="form-field form-field--full">
                  <label className="form-label" htmlFor="checkout-address">
                    Địa chỉ cụ thể *
                  </label>
                  <input
                    className={`form-input${errors.address ? ' is-invalid' : ''}`}
                    id="checkout-address"
                    type="text"
                    autoComplete="street-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Số nhà, tên đường, tòa nhà..."
                  />
                  <span className="form-error">{errors.address || ''}</span>
                </div>
              </div>
            </section>

            <section className="checkout-section" aria-labelledby="step-delivery">
              <div className="checkout-section__head">
                <h2 className="checkout-section__title" id="step-delivery">
                  <span className="checkout-section__num">03</span>
                  <span>Phương thức giao hàng</span>
                </h2>
              </div>
              <div className="radio-stack">
                <label className="radio-card is-selected">
                  <span className="radio-card__left">
                    <input
                      className="radio-card__input"
                      type="radio"
                      name="shipping_method"
                      defaultChecked
                    />
                    <span>
                      <span className="radio-card__title">Giao hàng tiêu chuẩn</span>
                      <span className="radio-card__desc" style={{ display: 'block' }}>
                        Dự kiến 2–4 ngày làm việc kể từ khi xác nhận đơn
                      </span>
                    </span>
                  </span>
                  <span className="radio-card__price">
                    {items.length > 0 && shippingFeeVnd === 0
                      ? 'Miễn phí'
                      : formatVnd(config.standardShippingFeeVnd)}
                  </span>
                </label>
              </div>
            </section>

            <section className="checkout-section" aria-labelledby="step-payment">
              <div className="checkout-section__head">
                <h2 className="checkout-section__title" id="step-payment">
                  <span className="checkout-section__num">04</span>
                  <span>Phương thức thanh toán</span>
                </h2>
              </div>
              <div className="radio-stack">
                <label className="radio-card is-selected">
                  <span className="radio-card__left">
                    <input
                      className="radio-card__input"
                      type="radio"
                      name="payment_method"
                      defaultChecked
                      readOnly
                    />
                    <span>
                      <span className="radio-card__title">Chuyển khoản ngân hàng (QR)</span>
                      <span className="radio-card__desc" style={{ display: 'block' }}>
                        Hiển thị mã QR chuyển khoản ngay sau khi bấm Đặt hàng.
                      </span>
                    </span>
                  </span>
                </label>
              </div>
            </section>

            <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>
              Thông tin của bạn chỉ được sử dụng để xử lý và giao đơn hàng.
            </p>
            {submitError && (
              <div className="order-status-banner" role="alert">
                <strong>Không thể xử lý đơn hàng:</strong> {submitError}
              </div>
            )}
          </div>

          <aside aria-label="Tóm tắt đơn hàng">
            <div className="summary-box">
              <h2 className="summary-box__title">Món quà của bạn</h2>
              <p className="summary-box__count">{totalCount} sản phẩm</p>

              <div className="summary-items">
                {items.length === 0 ? (
                  <div
                    className="empty-state-box"
                    style={{ padding: '1.5rem 1rem', background: 'var(--color-cream)' }}
                  >
                    <p style={{ color: 'var(--color-muted)' }}>
                      Chưa có sản phẩm nào trong giỏ hàng.
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.6rem',
                        marginTop: '1rem',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn--outline"
                        onClick={() => addToCart('vong-nguyet-que-evergreen', 1)}
                      >
                        Thêm Vòng nguyệt quế Evergreen
                      </button>
                      <Link
                        href="/collections"
                        className="inline-link"
                        style={{ justifyContent: 'center' }}
                      >
                        Xem tất cả sản phẩm ↗
                      </Link>
                    </div>
                  </div>
                ) : (
                  items.map((item) => (
                    <div className="summary-item" key={item.slug}>
                      <img
                        className="summary-item__img"
                        src={item.primary_image}
                        alt={item.name}
                        width={64}
                        height={64}
                      />
                      <div>
                        <p className="summary-item__name">{item.name}</p>
                        <p className="summary-item__meta">
                          {item.variant_label || item.category} · Số lượng: {item.quantity}
                        </p>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.5rem',
                            marginTop: '0.35rem',
                          }}
                        >
                          <p className="summary-item__price">{formatVnd(item.line_total_vnd)}</p>
                          <div
                            style={{
                              display: 'flex',
                              gap: '0.5rem',
                              fontSize: '0.75rem',
                              color: 'var(--color-muted)',
                            }}
                          >
                            <button
                              type="button"
                              aria-label={`Giảm ${item.name}`}
                              onClick={() => updateQuantity(item.slug, item.quantity - 1)}
                            >
                              −
                            </button>
                            <button
                              type="button"
                              aria-label={`Tăng ${item.name}`}
                              onClick={() => updateQuantity(item.slug, item.quantity + 1)}
                            >
                              +
                            </button>
                            <button
                              type="button"
                              aria-label={`Xóa ${item.name}`}
                              onClick={() => removeFromCart(item.slug)}
                            >
                              Xóa
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="promo-row">
                <label htmlFor="promo-code-input" className="sr-only">
                  Mã ưu đãi
                </label>
                <input
                  className="form-input"
                  id="promo-code-input"
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Mã ưu đãi"
                />
                <button type="button" className="btn btn--forest" onClick={handleApplyPromo}>
                  Áp dụng
                </button>
              </div>
              {promoMsg && (
                <p
                  className="form-error"
                  style={{ color: 'var(--color-ink-soft)', marginTop: '0.35rem' }}
                >
                  {promoMsg}
                </p>
              )}

              <label className="gift-wrap-toggle">
                <input
                  type="checkbox"
                  checked={giftWrap}
                  onChange={(e) => setGiftWrap(e.target.checked)}
                />
                <span>Gói quà &amp; thiệp viết tay miễn phí</span>
              </label>

              {giftWrap && (
                <div className="gift-note-box">
                  <label
                    className="form-label"
                    htmlFor="gift-note-input"
                    style={{
                      color: 'var(--color-muted)',
                      fontWeight: 400,
                      display: 'block',
                      marginBottom: '0.4rem',
                    }}
                  >
                    Lời nhắn yêu thương (không bắt buộc)
                  </label>
                  <textarea
                    className="form-textarea"
                    id="gift-note-input"
                    rows={2}
                    value={giftNote}
                    onChange={(e) => setGiftNote(e.target.value)}
                    placeholder="Gửi một điều thật ấm áp..."
                  />
                </div>
              )}

              <div className="summary-totals">
                <div className="summary-row">
                  <span>Tạm tính</span>
                  <span>{formatVnd(subtotalVnd)}</span>
                </div>
                {discountVnd > 0 && (
                  <div className="summary-row">
                    <span>Ưu đãi (tạm tính)</span>
                    <span>-{formatVnd(discountVnd)}</span>
                  </div>
                )}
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
                <span className="summary-total__label">Tổng thanh toán</span>
                <span className="summary-total__value">{formatVnd(finalTotal)}</span>
              </div>
              <p className="summary-vat">Giá đã bao gồm thuế VAT</p>

              <button
                type="submit"
                className="btn btn--primary btn--full"
                disabled={items.length === 0 || submitting}
                style={{ marginTop: '1.25rem' }}
              >
                <span>
                  {submitting ? 'Đang tạo đơn...' : `Đặt hàng · ${formatVnd(finalTotal)}`}
                </span>
                {!submitting && <span aria-hidden="true">↗</span>}
              </button>
              <p className="summary-consent">
                Bằng việc đặt hàng, bạn đồng ý với Điều khoản mua hàng và Chính sách bảo mật của
                chúng tôi.
              </p>
            </div>

            <div className="support-card">
              <h3 className="support-card__title">Luôn ở đây để giúp bạn</h3>
              <p className="support-card__meta">
                {config.contactEmail} · {config.supportHours}
              </p>
            </div>
          </aside>
        </form>
      </div>

      {modalOrder && (
        <QrPaymentView
          order={modalOrder}
          isModal
          onConfirmed={() => clearCart()}
          onClose={() => setModalOrder(null)}
        />
      )}
    </main>
  );
}
