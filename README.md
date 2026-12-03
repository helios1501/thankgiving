# Merry & Gather Store (Next.js App Router)

Website bán sản phẩm trang trí nhà cửa & quà tặng mùa lễ (Giáng sinh, Thanksgiving), xây bằng **Next.js App Router** (React 19, TypeScript).

```
┌───────────────────────────┐
│  Google Sheets (READ-ONLY)│
│  Sheet 1 → Sản phẩm       │
│  Sheet 2 → Ngân hàng       │
└───────────┬───────────────┘
            │ fetch CSV (cache 30s)
            ▼
       Website hiển thị
            │
            │ User đặt hàng
            ▼
       Gửi email cho chủ shop ──► SMTP / Resend
```

**Không có file CSV, không có database.** Google Sheets chỉ dùng để đọc dữ liệu lên web. Đơn hàng không lưu vào đâu — hệ thống gửi email cho bạn.

## Cấu trúc thư mục

```text
├── src/
│   ├── app/                  # App Router pages & /api/v1/* Route Handlers
│   ├── components/
│   │   ├── checkout/         # QrPaymentModal
│   │   ├── home/             # NewsletterForm
│   │   ├── layout/           # SiteChrome, StoreProvider
│   │   └── product/          # ProductCard, ProductDetailClient
│   ├── config/
│   │   └── site-content.ts   # Nội dung site (hero, story, SEO, liên hệ)
│   ├── lib/                  # Google Sheets reader, Orders, SePay QR, Email
│   └── styles/               # globals.css
├── public/                   # Static assets & ảnh sản phẩm
├── docs/                     # Hướng dẫn cấu hình
├── next.config.ts
├── tsconfig.json
└── package.json
```

### Các module chính

| File | Vai trò |
|---|---|
| `src/lib/google-sheets.ts` | Đọc Sheet 1 (sản phẩm) & Sheet 2 (ngân hàng) từ published CSV |
| `src/lib/sheet-content.ts` | Đọc tab nội dung site/danh mục (tuỳ chọn) |
| `src/lib/catalog.ts` | Gom sản phẩm + danh mục + nội dung thành catalog cho web |
| `src/lib/order-memory.ts` | Giữ đơn hàng tạm trong RAM (để hiện QR cho khách) |
| `src/lib/orders.ts` | Tạo đơn, xác nhận chuyển khoản, gửi email |
| `src/lib/sepay.ts` | Sinh QR VietQR/SePay + xử lý webhook ngân hàng |
| `src/lib/email.ts` | Gửi email thông báo đơn hàng (SMTP hoặc Resend) |
| `src/config/site-content.ts` | Nội dung site mặc định (sửa trong code) |

## Cấu hình `.env`

```env
NODE_ENV=development
PORT=3000
SITE_URL=https://merryandgather.vn

# Sheet 1 — danh sách sản phẩm
GOOGLE_SHEET_PRODUCTS_CSV_URL=<link publish CSV của tab sản phẩm>

# Sheet 2 — thông tin tài khoản ngân hàng
GOOGLE_SHEET_BANK_CSV_URL=<link publish CSV của tab ngân hàng>
```

Thêm vào `.env` nếu muốn nhận đơn qua email:

```env
ORDER_NOTIFY_EMAIL=email-nhan-don-cua-ban@gmail.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=email-nhan-don-cua-ban@gmail.com
SMTP_PASS=<app-password-16-ky-tu>
SMTP_FROM=Merry & Gather <email-nhan-don-cua-ban@gmail.com>
```

> Chưa cấu hình email → đơn hàng được in ra console server log làm dự phòng.

## Chạy cục bộ

```powershell
npm install
npm run dev        # http://localhost:3000

# hoặc production
npm run build
npm run start
```

## Thêm / sửa sản phẩm

Thêm 1 dòng vào **Sheet 1** trên Google Sheets → lưu → website tự cập nhật sau tối đa 30 giây.
Cần refresh ngay: `POST /api/v1/sheets/refresh`.

Chi tiết cấu trúc cột: [docs/GOOGLE_SHEETS_SETUP.md](docs/GOOGLE_SHEETS_SETUP.md).
