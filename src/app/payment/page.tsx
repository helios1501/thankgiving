'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useState } from 'react';
import { QrOrderInfo, QrPaymentView } from '@/components/checkout/QrPaymentModal';
import { useStore } from '@/components/layout/StoreProvider';

function PaymentPageContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');
  const { clearCart } = useStore();

  const [loading, setLoading] = useState(Boolean(orderId));
  const [errorMsg, setErrorMsg] = useState('');
  const [order, setOrder] = useState<QrOrderInfo | null>(null);

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/payment-status`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không tìm thấy đơn hàng.');
        if (!cancelled) setOrder(data);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Không tải được thông tin thanh toán.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  if (!orderId) {
    return (
      <div className="summary-box">
        <p>Chưa có mã đơn hàng để thanh toán.</p>
        <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link href="/checkout" className="btn btn--primary">
            Đi đến trang thanh toán ↗
          </Link>
          <Link href="/" className="btn btn--outline">
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="summary-box">
        <p>Đang tải thông tin thanh toán...</p>
      </div>
    );
  }

  if (errorMsg || !order) {
    return (
      <div className="summary-box">
        <p>{errorMsg || 'Không tìm thấy đơn hàng.'}</p>
        <div style={{ marginTop: '1.25rem' }}>
          <Link href="/checkout" className="btn btn--primary">
            Quay lại thanh toán
          </Link>
        </div>
      </div>
    );
  }

  const alreadyDone =
    order.paymentStatus === 'PAID' || order.paymentStatus === 'CUSTOMER_CONFIRMED';

  return (
    <QrPaymentView
      order={order}
      initialDone={alreadyDone}
      onConfirmed={() => clearCart()}
    />
  );
}

export default function PaymentPage() {
  return (
    <main id="main-content">
      <div className="container" style={{ paddingBlock: '3.5rem 5rem', maxWidth: '680px' }}>
        <p className="eyebrow">Thanh toán chuyển khoản</p>
        <h1 className="checkout-hero__title" style={{ marginBottom: '1rem' }}>
          Quét mã QR để hoàn tất đơn hàng
        </h1>
        <Suspense
          fallback={
            <div className="summary-box">
              <p>Đang tải thông tin thanh toán...</p>
            </div>
          }
        >
          <PaymentPageContent />
        </Suspense>
      </div>
    </main>
  );
}
