import type { Metadata } from 'next';
import React from 'react';
import { SiteChrome } from '@/components/layout/SiteChrome';
import { StoreProvider } from '@/components/layout/StoreProvider';
import { getPublicStoreCatalog } from '@/lib/catalog';
import '@/styles/globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Merry & Gather — Trang trí nhà cửa & Quà tặng mùa lễ',
  description:
    'Sản phẩm trang trí Giáng sinh, bàn tiệc Thanksgiving, nến thơm và hộp quà tặng tinh tế tại Merry & Gather.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { products, content } = await getPublicStoreCatalog();

  const config = {
    freeShippingThresholdVnd: Number(content.free_shipping_threshold_vnd || 800000),
    standardShippingFeeVnd: Number(content.standard_shipping_fee_vnd || 30000),
    contactEmail: content.contact_email || 'hello@merryandgather.vn',
    supportHours: content.support_hours || '9:00–18:00 mỗi ngày',
    brandName: content.brand_name || 'merry & gather',
    brandTagline: content.brand_tagline || 'TRANG TRÍ CHO NHỮNG ĐIỀU Ý NGHĨA',
    announcementText:
      content.announcement_text ||
      'Một mùa trao gửi yêu thương  •  Miễn phí vận chuyển cho đơn từ 800.000đ',
    footerDescription:
      content.footer_description ||
      'Những món đồ nhỏ. Những mùa lễ đáng nhớ.\nĐược chọn bằng sự tinh tế, gửi đi bằng yêu thương.',
  };

  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&family=Cormorant+Garamond:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <StoreProvider products={products} config={config}>
          <SiteChrome>{children}</SiteChrome>
        </StoreProvider>
      </body>
    </html>
  );
}
