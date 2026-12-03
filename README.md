# Merry & Gather Store (Next.js App Router)

Website bán sản phẩm trang trí nhà cửa & quà tặng mùa lễ (Giáng sinh, Thanksgiving), bố trí theo cấu trúc chuẩn **Next.js App Router** ở thư mục gốc (`src/`, `public/`, `data/`).

## Cấu trúc thư mục

```text
├── src/
│   ├── app/                  # App Router pages & /api/v1/* Route Handlers
│   ├── components/
│   │   ├── checkout/         # QrPaymentModal
│   │   ├── home/             # NewsletterForm
│   │   ├── layout/           # SiteChrome, StoreProvider
│   │   └── product/          # ProductCard, ProductDetailClient
│   ├── lib/                  # CSV storage, Google Sheets 2-sheet parser, Orders, SePay, Email
│   └── styles/               # globals.css
├── public/                   # Static assets & placeholder images
├── data/                     # store_data_all_in_one.csv + 2 file CSV cho Google Sheets
├── scripts/                  # CSV schema validator & Google Sheets CSV generator
├── docs/                     # GOOGLE_SHEETS_SETUP.md, SEPAY_SETUP.md
├── next.config.ts
├── tsconfig.json
└── package.json
```

## Chạy cục bộ

1. Cài dependencies:
```powershell
npm install
```
2. Tạo `.env` từ `.env.example` (xem hướng dẫn [docs/GOOGLE_SHEETS_SETUP.md](docs/GOOGLE_SHEETS_SETUP.md) và [docs/SEPAY_SETUP.md](docs/SEPAY_SETUP.md)).
3. Kiểm tra CSV & Build production:
```powershell
npm run build
```
4. Chạy dev hoặc production:
```powershell
npm run dev
# hoặc sau khi build:
npm run start
```
Mở `http://localhost:3000`.
