# Merry & Gather Store

Website bán sản phẩm trang trí nhà cửa & quà tặng mùa lễ (Giáng sinh, Thanksgiving), xây dựng theo đúng kiến trúc trong [project.md](project.md):

- **Frontend (`apps/web/`):** HTML5 + CSS3 thuần (không Tailwind/Bootstrap) + Vanilla JS ES Modules (không React/Vue/Next).
- **Backend (`apps/api/`):** NestJS (`CsvStorageService`, `ProductsModule`, `OrdersModule`, `PaymentsModule`, `SepayModule`, `EmailService` dùng `nodemailer`).
- **Dữ liệu nguồn duy nhất:** `data/store_data_all_in_one.csv` (42 cột, UTF-8 BOM, RFC-4180, không database).
- **Static Site Generator (`scripts/`):** Sinh HTML tĩnh SEO-friendly từ CSV (`index.html`, `/products/<slug>/`, `/collections/`, `/cart/`, `/checkout/`, `/payment/`, `404.html`, `sitemap.xml`, `robots.txt`).
- **Ảnh minh họa:** Đang dùng SVG placeholder tại `apps/web/assets/images/placeholders/` chờ ảnh chính thức từ chủ shop.

## Cài đặt & chạy cục bộ

1. Cài dependencies cho NestJS API:
```powershell
npm --prefix apps/api install
```
2. Tạo file `.env` từ `.env.example` và điền thông tin tài khoản ngân hàng + Gmail App Password (hoặc `RESEND_API_KEY`) theo hướng dẫn tại [docs/SEPAY_SETUP.md](docs/SEPAY_SETUP.md).
3. Build toàn bộ web tĩnh & NestJS API:
```powershell
npm run build
```
4. Chạy cả NestJS API (`:3000`) và Web preview (`:8080`, proxy `/api/v1` sang `:3000`):
```powershell
npm run dev
```
Mở trình duyệt tại `http://127.0.0.1:8080`.
