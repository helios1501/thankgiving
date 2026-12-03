import Link from 'next/link';
import React from 'react';

export default function NotFoundPage() {
  return (
    <main id="main-content" className="container error-404">
      <p className="eyebrow">404 · Không tìm thấy nội dung</p>
      <h1 className="error-404__title">Có vẻ góc nhỏ này chưa được thắp nến.</h1>
      <p style={{ marginTop: '1rem', color: 'var(--color-muted)' }}>
        Liên kết bạn vừa mở không tồn tại hoặc sản phẩm đã tạm ẩn.
      </p>
      <div
        style={{
          marginTop: '2rem',
          display: 'flex',
          justifyContent: 'center',
          gap: '0.85rem',
          flexWrap: 'wrap',
        }}
      >
        <Link href="/" className="btn btn--primary">
          Về trang chủ ↗
        </Link>
        <Link href="/collections" className="btn btn--outline">
          Xem bộ sưu tập
        </Link>
      </div>
    </main>
  );
}
