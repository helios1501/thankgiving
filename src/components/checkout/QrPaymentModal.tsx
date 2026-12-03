'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatVnd } from '@/components/layout/StoreProvider';

export interface QrOrderInfo {
  orderId: string;
  paymentCode: string;
  totalVnd: number;
  expiresMinutes?: number;
  paymentStatus?: string;
  qr: {
    configured: boolean;
    bankName?: string;
    bankCode: string;
    accountNumber: string;
    accountName: string;
    qrUrl: string;
  } | null;
  email?: {
    sent?: boolean;
    recipient?: string;
    reason?: string;
  };
}

function PlaceholderQrSvg({ paymentCode, amountVnd }: { paymentCode: string; amountVnd: number }) {
  return (
    <>
      <svg
        width="176"
        height="176"
        viewBox="0 0 176 176"
        role="img"
        aria-label="Mã QR mẫu chờ cấu hình tài khoản ngân hàng"
      >
        <rect width="176" height="176" fill="#FFFFFF" />
        <rect x="12" y="12" width="42" height="42" fill="none" stroke="#1F352C" strokeWidth="6" />
        <rect x="24" y="24" width="18" height="18" fill="#1F352C" />
        <rect x="122" y="12" width="42" height="42" fill="none" stroke="#1F352C" strokeWidth="6" />
        <rect x="134" y="24" width="18" height="18" fill="#1F352C" />
        <rect x="12" y="122" width="42" height="42" fill="none" stroke="#1F352C" strokeWidth="6" />
        <rect x="24" y="134" width="18" height="18" fill="#1F352C" />
        <g fill="#1F352C">
          <rect x="68" y="18" width="10" height="10" />
          <rect x="88" y="18" width="18" height="10" />
          <rect x="68" y="38" width="22" height="10" />
          <rect x="98" y="38" width="12" height="10" />
          <rect x="18" y="70" width="16" height="10" />
          <rect x="44" y="70" width="28" height="10" />
          <rect x="84" y="70" width="18" height="18" />
          <rect x="114" y="70" width="16" height="10" />
          <rect x="142" y="70" width="18" height="18" />
          <rect x="18" y="92" width="32" height="12" />
          <rect x="64" y="96" width="12" height="22" />
          <rect x="94" y="98" width="26" height="12" />
          <rect x="130" y="98" width="28" height="12" />
          <rect x="70" y="128" width="24" height="12" />
          <rect x="106" y="128" width="18" height="12" />
          <rect x="136" y="128" width="24" height="24" />
          <rect x="70" y="150" width="40" height="10" />
          <rect x="118" y="150" width="12" height="10" />
        </g>
      </svg>
      <p
        style={{
          marginTop: '0.45rem',
          fontSize: '0.6875rem',
          textAlign: 'center',
          color: 'var(--color-muted)',
          lineHeight: 1.35,
        }}
      >
        QR mẫu ({paymentCode} · {formatVnd(amountVnd)})
        <br />
        Điền ngân hàng &amp; STK vào Sheet 2 hoặc <code>.env</code>.
      </p>
    </>
  );
}

export function QrPaymentView({
  order,
  initialDone = false,
  onConfirmed,
  isModal = false,
  onClose,
}: {
  order: QrOrderInfo;
  initialDone?: boolean;
  onConfirmed?: () => void;
  isModal?: boolean;
  onClose?: () => void;
}) {
  const [doneData, setDoneData] = useState<QrOrderInfo | null>(
    initialDone ? order : null
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [secondsLeft, setSecondsLeft] = useState((order.expiresMinutes || 30) * 60);

  useEffect(() => {
    if (doneData) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [doneData]);

  useEffect(() => {
    if (doneData) return;
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/orders/${encodeURIComponent(order.orderId)}/payment-status`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.paymentStatus === 'PAID') {
          setDoneData(data);
          onConfirmed?.();
        }
      } catch {
        // ignore transient errors
      }
    }, 5000);
    return () => clearInterval(poll);
  }, [doneData, order.orderId, onConfirmed]);

  const copyValue = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1500);
    } catch {
      // clipboard denied
    }
  };

  const handleConfirmTransfer = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(
        `/api/v1/orders/${encodeURIComponent(order.orderId)}/confirm-transfer`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xác nhận chuyển khoản.');
      setDoneData(data);
      onConfirmed?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    } finally {
      setSubmitting(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const content = doneData ? (
    <div>
      <p className="eyebrow">Cảm ơn bạn</p>
      <h2 className="payment-modal__title">Đã ghi nhận xác nhận chuyển khoản</h2>
      <div className="payment-success-box">
        <p>
          <strong>Mã đơn hàng:</strong> {doneData.orderId}
        </p>
        {doneData.paymentCode && (
          <p>
            <strong>Mã thanh toán:</strong> {doneData.paymentCode}
          </p>
        )}
        <p>
          <strong>Tổng thanh toán:</strong> {formatVnd(doneData.totalVnd)}
        </p>
        <p style={{ marginTop: '0.6rem' }}>
          Chúng tôi đã ghi nhận thông báo Đã chuyển tiền của bạn và sẽ kiểm tra giao dịch sớm nhất.
        </p>
        <p style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--color-muted)' }}>
          {doneData.email?.sent
            ? `Thông tin đơn hàng đã được gửi qua email tới chủ shop (${doneData.email.recipient || ''}).`
            : `Đơn hàng đã được lưu vào hệ thống CSV. (${doneData.email?.reason || 'Chưa cấu hình SMTP/Resend trong .env.'})`}
        </p>
      </div>
      <div className="payment-modal__actions">
        <Link href="/" className="btn btn--primary btn--full" onClick={onClose}>
          Về trang chủ ↗
        </Link>
        <Link href="/collections" className="btn btn--outline btn--full" onClick={onClose}>
          Tiếp tục xem sản phẩm
        </Link>
      </div>
    </div>
  ) : (
    <div>
      <p className="eyebrow">Chuyển khoản ngân hàng</p>
      <h2 className="payment-modal__title">Quét mã QR để thanh toán</h2>
      <p style={{ marginTop: '0.45rem', fontSize: '0.8125rem', color: 'var(--color-ink-soft)' }}>
        Mở ứng dụng ngân hàng, quét mã bên dưới (số tiền và nội dung đã được điền sẵn), sau đó nhấn{' '}
        <strong>Đã chuyển tiền</strong>.
      </p>

      <div className="payment-qr-card">
        <div className="payment-qr-box">
          {order.qr && order.qr.configured && order.qr.qrUrl ? (
            <>
              <img
                src={order.qr.qrUrl}
                alt={`Mã QR chuyển khoản ${order.paymentCode}`}
                width={180}
                height={180}
              />
              <span style={{ marginTop: '0.4rem', fontSize: '0.6875rem', color: 'var(--color-muted)' }}>
                Quét bằng app ngân hàng
              </span>
            </>
          ) : (
            <PlaceholderQrSvg paymentCode={order.paymentCode} amountVnd={order.totalVnd} />
          )}
        </div>

        <div className="payment-qr-details">
          <div className="payment-detail-row">
            <span className="payment-detail-row__label">Mã đơn hàng</span>
            <span className="payment-detail-row__val">{order.orderId}</span>
          </div>
          <div className="payment-detail-row">
            <span className="payment-detail-row__label">Ngân hàng</span>
            <span className="payment-detail-row__val">
              {order.qr?.bankName || order.qr?.bankCode || '—'}
            </span>
          </div>
          <div className="payment-detail-row">
            <span className="payment-detail-row__label">Số tài khoản</span>
            <span className="payment-detail-row__val">
              <span>{order.qr?.accountNumber || '—'}</span>
              {order.qr?.accountNumber && order.qr.accountNumber !== 'Chưa cấu hình' && (
                <button
                  type="button"
                  className="copy-chip"
                  onClick={() => copyValue('acc', order.qr!.accountNumber)}
                >
                  {copiedKey === 'acc' ? 'Đã chép' : 'Sao chép'}
                </button>
              )}
            </span>
          </div>
          <div className="payment-detail-row">
            <span className="payment-detail-row__label">Chủ tài khoản</span>
            <span className="payment-detail-row__val">{order.qr?.accountName || '—'}</span>
          </div>
          <div className="payment-detail-row">
            <span className="payment-detail-row__label">Số tiền</span>
            <span className="payment-detail-row__val payment-detail-row__val--price">
              {formatVnd(order.totalVnd)}
            </span>
          </div>
          <div className="payment-detail-row" style={{ borderBottom: 0, paddingBottom: 0 }}>
            <span className="payment-detail-row__label">Nội dung CK</span>
            <span className="payment-detail-row__val">
              <span>{order.paymentCode}</span>
              <button
                type="button"
                className="copy-chip"
                onClick={() => copyValue('code', order.paymentCode)}
              >
                {copiedKey === 'code' ? 'Đã chép' : 'Sao chép'}
              </button>
            </span>
          </div>
        </div>
      </div>

      <div className="payment-modal__timer">
        <span>
          Trạng thái:{' '}
          <strong>{secondsLeft === 0 ? 'Hết thời gian giữ đơn' : 'Chờ chuyển khoản'}</strong>
        </span>
        <span>
          Giữ đơn trong: <strong>{mins}:{secs}</strong>
        </span>
      </div>

      {errorMsg && <p className="form-error">{errorMsg}</p>}

      <div className="payment-modal__actions">
        <button
          type="button"
          className="btn btn--primary btn--full"
          disabled={submitting}
          onClick={handleConfirmTransfer}
        >
          <span>{submitting ? 'Đang gửi xác nhận & email đơn hàng...' : 'Đã chuyển tiền'}</span>
          {!submitting && <span aria-hidden="true">↗</span>}
        </button>
        {isModal && (
          <Link
            href={`/payment?orderId=${encodeURIComponent(order.orderId)}`}
            className="inline-link"
            style={{ justifyContent: 'center', fontSize: '0.75rem' }}
          >
            Mở trang thanh toán riêng ↗
          </Link>
        )}
      </div>
    </div>
  );

  if (!isModal) {
    return <div className="summary-box">{content}</div>;
  }

  return (
    <div
      className="payment-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Thanh toán QR chuyển khoản"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="payment-modal__dialog">
        <button
          type="button"
          className="payment-modal__close"
          aria-label="Đóng cửa sổ thanh toán"
          onClick={onClose}
        >
          ✕
        </button>
        {content}
      </div>
    </div>
  );
}
