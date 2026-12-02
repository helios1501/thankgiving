# BUILD_PLAN.md — Merry & Gather Store

Tài liệu triển khai dành cho Google Antigravity Agent. Đọc toàn bộ file trước khi sửa code. Triển khai theo từng phase, kiểm thử sau mỗi phase và không tự ý thay đổi kiến trúc.

## 1. Mục tiêu sản phẩm

Xây dựng website bán sản phẩm trang trí nhà cửa và quà tặng theo design tham chiếu, gồm:

1. **Home:** Header/navigation, hero banner, danh mục/bộ sưu tập, sản phẩm nổi bật, nội dung thương hiệu và footer.
2. **Product Detail:** Gallery ảnh, tên sản phẩm, giá/giá gốc, mô tả, chọn số lượng, thêm giỏ/mua ngay, sản phẩm liên quan.
3. **Cart & Checkout:** Giỏ hàng, thông tin người mua, địa chỉ giao hàng, ghi chú, tóm tắt đơn hàng.
4. **Payment:** QR chuyển khoản SePay, trạng thái thanh toán và trang kết quả.

Phong cách: ấm áp, tinh tế, thiên nhiên; màu kem/beige kết hợp xanh lá đậm; hình ảnh sản phẩm/lifestyle lớn; typography thanh lịch; khoảng trắng rộng; responsive desktop/tablet/mobile. Bám sát design đã cung cấp, không tự ý đổi sang template thương mại điện tử phổ thông.

Mục tiêu kỹ thuật: website nhẹ, HTML tĩnh có nội dung SEO render sẵn, ít JavaScript, không dùng frontend framework và không dùng database.

## 2. Quyết định kiến trúc bắt buộc

| Hạng mục | Công nghệ/quyết định |
|---|---|
| Frontend | HTML5 + SCSS/CSS3 + Vanilla JavaScript ES Modules |
| Frontend framework | Không React, Vue, Angular, Next.js, Nuxt |
| CSS framework | Không Bootstrap, Tailwind |
| Backend | NestJS |
| Database | Không sử dụng database engine |
| Nguồn dữ liệu/lưu trữ | Một file CSV duy nhất: `store_data_all_in_one.csv` |
| Payment | SePay QR + Webhook |
| Frontend hosting | Cloudflare Pages |
| Backend hosting | Render |
| Persistent storage | Render Persistent Disk |
| Build | Node.js scripts đơn giản |

### Quy tắc không được vi phạm

- Không thêm MongoDB, MySQL, PostgreSQL, SQLite, Redis, Firebase, Supabase hoặc database khác.
- Không tạo thêm CSV phụ. Tất cả dữ liệu nghiệp vụ nằm trong một file CSV duy nhất.
- Không thêm CMS hoặc admin dashboard nếu chưa được yêu cầu.
- Không đưa secret, SePay API key/token vào frontend, CSV public hoặc Git.
- Không để frontend quyết định giá, trạng thái thanh toán hoặc trạng thái đơn hàng.
- Không expose CSV chứa đơn hàng/thông tin khách hàng qua static hosting.
- Không thay CSV bằng JSON làm nguồn lưu trữ chính. Có thể generate JSON build artifact từ CSV cho dữ liệu sản phẩm công khai; không đưa dữ liệu đơn hàng/khách hàng vào artifact.
- Không tự ý đổi stack hoặc thêm dependency lớn khi chưa có lý do.

## 3. Cấu trúc repository mục tiêu

Điều chỉnh theo repository hiện có; không xóa code đang hoạt động trước khi kiểm tra.

```text
merry-gather/
├── apps/
│   ├── web/
│   │   ├── index.html
│   │   ├── products/
│   │   │   └── <product-slug>/index.html
│   │   ├── cart/index.html
│   │   ├── checkout/index.html
│   │   ├── payment/index.html
│   │   ├── assets/
│   │   │   ├── css/
│   │   │   ├── js/
│   │   │   ├── images/
│   │   │   └── fonts/
│   │   ├── robots.txt
│   │   └── sitemap.xml
│   └── api/
│       └── src/
│           ├── products/
│           ├── orders/
│           ├── payments/
│           ├── sepay/
│           ├── csv-storage/
│           └── config/
├── data/
│   └── store_data_all_in_one.csv
├── scripts/
│   ├── validate-csv.mjs
│   ├── build-static-pages.mjs
│   └── generate-sitemap.mjs
├── docs/
├── .env.example
├── .gitignore
└── README.md
```

Nếu project đã có monorepo/cấu trúc khác, giữ cấu trúc hiện tại nếu hợp lý và ghi rõ quyết định.

## 4. CSV — nguồn dữ liệu duy nhất

Dùng file `store_data_all_in_one.csv` đã cung cấp. File hiện có 42 cột và dữ liệu mẫu thuộc các loại `product`, `category`, `site_content`.

### 4.1 Record types

| record_type | Ý nghĩa | Quy ước |
|---|---|---|
| `product` | Sản phẩm | Một dòng cho mỗi sản phẩm |
| `category` | Danh mục | Một dòng cho mỗi danh mục |
| `site_content` | Nội dung/cấu hình website | Một dòng cho mỗi content key |
| `order` | Đơn hàng | Một dòng cho mỗi đơn |
| `order_item` | Chi tiết đơn hàng | Một dòng cho mỗi sản phẩm trong đơn |
| `payment` | Giao dịch thanh toán | Một dòng cho mỗi payment attempt/giao dịch |

### 4.2 Mapping cột

Các cột hiện có:

```text
record_type, record_id, parent_id, status,
slug, name, category, short_description, description,
price_vnd, compare_at_price_vnd, sku, quantity, stock_quantity,
is_featured, is_new, is_bestseller, badge,
primary_image, gallery_images, sort_order,
customer_name, customer_phone, customer_email,
shipping_address, shipping_note,
subtotal_vnd, shipping_fee_vnd, discount_vnd, total_vnd,
payment_method, payment_status, payment_code,
sepay_transaction_id, sepay_reference_code, paid_at,
content_key, content_value, seo_title, seo_description,
created_at, updated_at
```

Mapping:
- `product`: `record_id` là product ID; dùng `slug`, `name`, `category`, mô tả, giá, SKU, tồn kho, cờ hiển thị và image fields.
- `category`: `record_id` là category ID; `name`/`category` là tên danh mục; `sort_order` là thứ tự.
- `site_content`: `record_id` là content record ID; `content_key` unique; `content_value` là nội dung.
- `order`: `record_id` là order ID; dùng customer, shipping, subtotal, shipping fee, discount, total, status và timestamps.
- `order_item`: `record_id` là order-item ID; `parent_id` là order ID; dùng `sku`, `name`, `slug`, `quantity`, `price_vnd` làm snapshot tại thời điểm mua. Không dùng giá hiện tại để tính lại đơn cũ.
- `payment`: `record_id` là payment ID; `parent_id` là order ID; dùng payment method/status/code, SePay transaction/reference IDs và thông tin amount được thống nhất trong implementation.

Nếu thiếu trường nghiệp vụ:
1. Kiểm tra có thể dùng trường hiện có không.
2. Nếu không thể, đề xuất cập nhật schema CSV trước khi code.
3. Không tạo CSV thứ hai.
4. Không âm thầm tái sử dụng một cột với ý nghĩa mơ hồ.

### 4.3 Quy tắc dữ liệu

- UTF-8 BOM để tương thích Excel tiếng Việt.
- Dùng CSV parser/stringifier hỗ trợ quoted field, dấu phẩy, dấu nháy kép và newline.
- Không parse CSV bằng `split(',')`.
- Validate header và `record_type` khi backend khởi động.
- `record_id` unique; product slug unique; `site_content.content_key` unique.
- Giá lưu số nguyên VND, không có dấu phân cách hàng nghìn.
- Boolean dùng nhất quán `true`/`false`.
- Timestamp dùng ISO 8601 UTC.
- Không lưu QR image/base64 vào CSV; chỉ lưu payment metadata cần thiết.
- Không lưu thông tin thẻ hoặc thông tin đăng nhập của khách.

### 4.4 Ghi CSV an toàn — bắt buộc

CSV không có transaction/concurrency như database. Backend cần:
1. Một `CsvStorageService` duy nhất quản lý tất cả thao tác đọc/ghi.
2. Serialize thao tác ghi bằng queue/mutex trong một process.
3. Đọc dữ liệu, validate, áp dụng thay đổi rồi ghi file tạm cùng filesystem.
4. Flush/close file, sau đó atomic rename file tạm thay file chính.
5. Không cho hai backend instance cùng ghi một file. Production chỉ chạy một instance.
6. Có backup/restore procedure và log lỗi ghi file.
7. Không gọi `fs.writeFile` đồng thời từ nhiều request lên cùng file.
8. Nếu ghi file thất bại hoặc disk hết dung lượng, API phải trả lỗi; không báo tạo đơn thành công giả.

Render cần Persistent Disk mount đúng nơi lưu CSV. Dùng environment variable, ví dụ:

```env
DATA_FILE_PATH=/var/data/store_data_all_in_one.csv
```

Không phụ thuộc filesystem ephemeral của container. Persistent Disk không thay thế cho backup.

## 5. Frontend pages và chức năng

### 5.1 Home page
- Header: logo/brand, navigation, cart indicator.
- Hero section theo design: heading, supporting text, CTA, ảnh lifestyle.
- Collection/category section.
- Featured products/best sellers.
- Editorial/lifestyle section.
- Footer: thông tin thương hiệu, liên hệ, chính sách.
- Product cards lấy dữ liệu generate từ CSV.
- CTA dẫn đến URL chi tiết sản phẩm thân thiện SEO.

### 5.2 Product detail
- URL riêng: `/products/<slug>/`.
- Breadcrumb.
- Gallery ảnh chính và thumbnails.
- Tên, giá, giá gốc nếu có, badge.
- Mô tả/thông tin sản phẩm.
- Quantity selector giới hạn theo tồn kho.
- Add to cart / Buy now.
- Related products theo category hoặc cấu hình.
- Product JSON-LD khớp với nội dung hiển thị.
- Slug không tồn tại hoặc sản phẩm inactive phải trả 404 phù hợp.

### 5.3 Cart
- Cart lưu tạm trong browser bằng localStorage.
- Chỉ lưu product ID/slug và quantity.
- Khi checkout, backend đọc lại giá và tồn kho từ CSV để tính tổng.
- Không tin price/subtotal/total do client gửi.
- Xử lý sản phẩm ngừng bán/hết hàng giữa lúc thêm giỏ và checkout.

### 5.4 Checkout
- Form: họ tên, số điện thoại, email nếu cần, địa chỉ, ghi chú.
- Validate client để hỗ trợ UX; backend validate lại toàn bộ.
- Hiển thị item snapshot, subtotal, shipping fee, discount nếu có và total.
- Chính sách giao hàng/đổi trả lấy từ `site_content`.
- Tạo order trạng thái chờ thanh toán.
- MVP không yêu cầu đăng ký tài khoản.

### 5.5 Payment
- Hiển thị mã đơn, số tiền, ngân hàng/tài khoản nhận, nội dung chuyển khoản và QR.
- QR phải được tạo riêng theo thông tin từng đơn; không dùng QR tĩnh chung.
- Hướng dẫn khách mở ứng dụng ngân hàng và quét QR.
- Trạng thái ban đầu `PENDING`.
- Frontend polling API trạng thái với interval hợp lý; dừng khi PAID/FAILED/EXPIRED hoặc rời trang.
- Có xử lý hết hạn và hướng dẫn liên hệ.
- Chỉ hiển thị thành công sau khi backend xác nhận webhook hợp lệ.

## 6. Backend API

Dùng REST API có version prefix, ví dụ `/api/v1`.

### Public data
- `GET /api/v1/products` — sản phẩm active; hỗ trợ filter category/featured.
- `GET /api/v1/products/:slug` — chi tiết sản phẩm.
- `GET /api/v1/categories` — danh mục.
- `GET /api/v1/site-content` — nội dung công khai.

### Orders
- `POST /api/v1/orders` — validate cart, đọc giá/tồn kho từ CSV, tính tổng ở server, tạo order và order_item rows.
- `GET /api/v1/orders/:orderId` — trả thông tin đơn cần thiết, không làm lộ dữ liệu cá nhân không cần thiết.
- `GET /api/v1/orders/:orderId/payment-status` — trạng thái thanh toán tối thiểu cho trang payment.

Không tạo public endpoint liệt kê toàn bộ đơn hàng/khách hàng.

### Payments / SePay
- `POST /api/v1/payments/:orderId/create` — tạo payment attempt và trả QR/payment instructions.
- `POST /api/v1/webhooks/sepay` — nhận webhook SePay.
- Xác minh webhook theo tài liệu SePay hiện hành.
- Kiểm tra đúng số tiền, mã tham chiếu/nội dung chuyển khoản và giao dịch.
- Chống xử lý webhook trùng lặp (idempotency).
- Chỉ đánh dấu PAID nếu giao dịch hợp lệ và khớp order đang chờ.
- Không cho một giao dịch thanh toán nhiều đơn.
- Lưu transaction/reference ID để đối soát.
- Không log secret hoặc dữ liệu nhạy cảm.

**Yêu cầu Agent:** Đọc tài liệu SePay chính thức trước khi implement. Không tự đoán endpoint, payload, header, chữ ký hay cách tạo QR. Ghi nguồn tài liệu và cấu hình cần thiết vào `docs/SEPAY_SETUP.md`.

## 7. SEO, performance và accessibility

### SEO
- Mỗi trang có title, meta description, canonical.
- Product detail có nội dung render sẵn trong HTML, không chờ JS fetch mới thấy tên/giá/mô tả.
- Semantic HTML: `header`, `nav`, `main`, `section`, `article`, `footer`.
- Heading hierarchy rõ ràng, mỗi trang có một H1 chính.
- Open Graph/Twitter metadata.
- `robots.txt`, `sitemap.xml`.
- Product JSON-LD; Breadcrumb structured data nếu phù hợp.
- 404 page thực sự.
- Không tạo URL query duplicate cho nội dung sản phẩm.
- Ảnh có alt text mô tả đúng nội dung.

### Performance
- Ưu tiên HTML/CSS; JS chỉ dùng cho tương tác cần thiết.
- Không dùng animation library nặng.
- Dùng responsive images (`srcset`, `sizes`) khi có nhiều kích cỡ.
- Ưu tiên WebP/AVIF khi có asset phù hợp.
- Ảnh hero above-the-fold không lazy-load; ảnh dưới fold dùng `loading="lazy"`.
- Khai báo width/height hoặc aspect-ratio tránh layout shift.
- Dùng `defer` hoặc `type="module"` cho JS.
- Font tối ưu số weight; ưu tiên WOFF2.
- Không thêm thư viện chỉ để làm một thao tác nhỏ.

### Accessibility
- Điều khiển được bằng bàn phím.
- Focus state rõ ràng.
- Form label chính xác.
- Contrast đủ đọc.
- Dùng button/link đúng semantic.
- Lỗi form có thể được screen reader nhận biết.
- Gallery/cart/payment status không phụ thuộc chỉ vào màu sắc.

## 8. Bảo mật và vận hành

- CORS chỉ cho phép frontend production và origin dev cần thiết.
- Rate limit endpoint tạo order và webhook phù hợp.
- Validate/sanitize input; giới hạn request body.
- HTTPS.
- Secret chỉ nằm trong Render Environment Variables.
- `.env` không commit; có `.env.example` placeholder.
- Không trả stack trace, secret hoặc path nội bộ cho client.
- Không expose raw CSV qua static web.
- Log order ID/payment ID để trace; tránh log toàn bộ địa chỉ/số điện thoại.
- Webhook idempotent.
- Backup CSV định kỳ ra vị trí an toàn.
- Có hướng dẫn phục hồi CSV.
- Có cảnh báo khi CSV không đọc/ghi được.

## 9. Environment variables

Tạo `.env.example`, không chứa secret thật. Tên biến SePay cần xác minh theo tài liệu chính thức.

```env
NODE_ENV=development
PORT=3000
WEB_ORIGIN=http://localhost:8080
API_BASE_URL=http://localhost:3000/api/v1

DATA_FILE_PATH=../../data/store_data_all_in_one.csv

SEPAY_ACCOUNT_NUMBER=
SEPAY_ACCOUNT_NAME=
SEPAY_BANK_CODE=
SEPAY_WEBHOOK_SECRET=
SEPAY_API_KEY=

ORDER_CODE_PREFIX=MG
PAYMENT_EXPIRES_MINUTES=30
```

Không giả định mọi biến SePay trên đều cần thiết. Không expose secret trong biến public frontend.

## 10. Build và deploy

### Frontend
- Build script đọc CSV, lọc record `product` active và `site_content` cần thiết.
- Generate home, product detail pages, 404 và sitemap.
- Build output chỉ chứa dữ liệu sản phẩm/nội dung công khai.
- Deploy output lên Cloudflare Pages.
- Không deploy CSV gốc chứa order/payment/customer rows.

### Backend
- Build NestJS và chạy production command; không dùng `start:dev`.
- Mount Render Persistent Disk.
- Cấu hình `DATA_FILE_PATH` vào mount path.
- Chỉ một backend instance có quyền ghi CSV.
- Health endpoint không trả nội dung CSV hoặc secrets.
- Kiểm tra webhook URL sau deploy.

## 11. Test plan và acceptance criteria

### CSV storage
- Đọc đúng tiếng Việt, dấu phẩy, quote và newline.
- Validate header, record_type và unique IDs.
- Thêm order/order_item/payment không làm mất record cũ.
- Hai request tạo order đồng thời không làm hỏng file.
- Atomic write hoạt động; lỗi ghi không báo thành công.
- Restart/redeploy backend không mất CSV trên Persistent Disk.

### Product/site
- Home hiển thị đúng nội dung và sản phẩm từ CSV.
- Chỉ hiển thị sản phẩm active.
- Product page đúng slug, giá, gallery và SEO metadata.
- Sản phẩm không tồn tại trả 404.
- Không có dữ liệu khách hàng/đơn hàng trong frontend build output.

### Cart/checkout
- Thêm/xóa/cập nhật số lượng hoạt động.
- Refresh vẫn giữ cart.
- Backend tự tính giá và tổng tiền.
- Không thể sửa giá qua DevTools để mua rẻ hơn.
- Validate số điện thoại/địa chỉ và dữ liệu bắt buộc.
- Sản phẩm hết hàng không thể đặt.

### Payment
- Mỗi order có payment code riêng.
- QR và nội dung chuyển khoản khớp order và số tiền.
- Webhook hợp lệ cập nhật PAID.
- Webhook sai xác thực, sai số tiền, sai mã hoặc trùng không làm đơn thành PAID.
- Frontend chỉ hiển thị thành công sau khi API xác nhận.
- Pending/expired được xử lý rõ ràng.

### SEO/performance
- Product page có nội dung HTML trước khi chạy JS.
- Title, description, canonical, sitemap và JSON-LD hợp lệ.
- Responsive desktop/tablet/mobile.
- Không có lỗi console nghiêm trọng.
- Chạy Lighthouse và ghi kết quả thực tế, không bịa điểm số.

## 12. Các phase triển khai

### Phase 0 — Repository audit
- Kiểm tra cấu trúc repo, package scripts, CSV và design assets.
- Không sửa/xóa code trước khi hiểu hiện trạng.
- Kiểm tra CSV header, encoding và record mẫu.
- Báo cáo file sẽ tạo/sửa.

**Deliverable:** `docs/IMPLEMENTATION_AUDIT.md`.

### Phase 1 — CSV data layer và static build
- Xây CSV parser/validator dùng chung.
- Chuẩn hóa đọc `product`, `category`, `site_content`.
- Tạo static generation script.
- Generate home và product pages.
- Generate sitemap/robots/404.
- Chưa làm order/payment.

**Exit criteria:** Build ổn định từ CSV; product HTML có nội dung SEO render sẵn.

### Phase 2 — UI implementation
- Dựng Home theo design.
- Dựng Product Detail theo design.
- Dựng responsive states.
- Tạo cart bằng Vanilla JS.
- Dùng placeholder có cấu trúc đường dẫn rõ ràng nếu chưa có ảnh thật; không mô tả placeholder là ảnh sản phẩm thật.

**Exit criteria:** Desktop/tablet/mobile không vỡ layout; CTA và cart hoạt động.

### Phase 3 — NestJS API và CSV storage
- Tạo CsvStorageService, validator, write queue/mutex, atomic write và backup.
- Tạo public product/category/content APIs nếu cần.
- Tạo order/order_item.
- Server-side validation, tính giá và kiểm tra tồn kho.
- Không tạo database hoặc CSV phụ.

**Exit criteria:** Order được ghi đúng một CSV; test ghi đồng thời và persistence sau restart.

### Phase 4 — SePay integration
- Đọc tài liệu SePay chính thức.
- Implement QR và webhook theo tài liệu.
- Verify webhook, amount, payment code/reference.
- Implement idempotency.
- Implement payment status API và frontend polling.
- Viết `docs/SEPAY_SETUP.md`.

**Exit criteria:** Test success, pending, invalid webhook, wrong amount, duplicate webhook và expired payment.

### Phase 5 — QA, SEO và hardening
- Test toàn bộ user journey.
- Kiểm tra bảo mật, CORS, rate limit và input validation.
- Kiểm tra SEO HTML, structured data, sitemap, 404.
- Responsive/accessibility/performance checks.
- Fix lỗi và ghi known limitations.

**Exit criteria:** Acceptance criteria ở mục 11 được kiểm tra; không còn blocker nghiêm trọng.

### Phase 6 — Deployment
- Deploy frontend lên Cloudflare Pages.
- Deploy API lên Render.
- Mount Persistent Disk và cấu hình `DATA_FILE_PATH`.
- Cấu hình environment variables.
- Cấu hình SePay webhook URL.
- Smoke test production từ xem sản phẩm đến thanh toán thử.
- Viết hướng dẫn deploy/rollback/backup.

**Exit criteria:** Production hoạt động; CSV tồn tại sau restart; webhook nhận được; không lộ secret.

## 13. Quy tắc làm việc cho Antigravity Agent

1. Đọc file plan này và audit repository trước khi code.
2. Thực hiện phase theo thứ tự; không nhảy sang payment khi product/static build chưa ổn định.
3. Trước mỗi phase, nêu mục tiêu, file dự kiến tạo/sửa và rủi ro.
4. Sau mỗi phase, chạy build/test/lint phù hợp và báo cáo kết quả thực tế.
5. Không giả lập test pass. Nếu chưa test được, ghi rõ lý do.
6. Không tự ý đổi stack, thêm framework hoặc database.
7. Không tự tạo thêm file CSV.
8. Không xóa/ghi đè CSV gốc; backup trước migration.
9. Nếu schema CSV thiếu dữ liệu cần thiết, đề xuất cập nhật schema trước khi triển khai phần phụ thuộc.
10. Nếu thiếu thông tin SePay, tra cứu tài liệu chính thức; chỉ hỏi người dùng khi cần credential/cấu hình tài khoản.
11. Ưu tiên code đơn giản, dễ bảo trì, ít dependency.
12. Cập nhật README và tài liệu vận hành sau khi hoàn thành.

## 14. Out of scope cho MVP

- Customer account/login.
- Admin dashboard.
- Coupon engine phức tạp.
- Multi-vendor.
- Nhiều kho hàng.
- Tích hợp vận chuyển tự động nếu chưa yêu cầu.
- Đa ngôn ngữ.
- Loyalty/points.
- Database hoặc CMS.

## 15. Thông tin cần chủ shop cung cấp

Không tự bịa; dùng placeholder trong giai đoạn phát triển:
- Logo và brand assets chính thức.
- Ảnh sản phẩm/lifestyle.
- Tên shop, hotline, email, địa chỉ.
- Chính sách giao hàng/đổi trả.
- Ngân hàng, số tài khoản, tên chủ tài khoản dùng cho SePay.
- SePay credentials/webhook configuration.
- Phí giao hàng và quy tắc miễn phí vận chuyển.

---

## Definition of Done

Website có Home, Product Detail, Cart, Checkout và Payment QR; nội dung sản phẩm được generate từ CSV thành HTML SEO-friendly; toàn bộ dữ liệu nghiệp vụ lưu trong đúng một file CSV; thanh toán SePay chỉ được xác nhận qua webhook đã xác thực; frontend không dùng framework; production deploy hoạt động và dữ liệu CSV được giữ an toàn sau restart.