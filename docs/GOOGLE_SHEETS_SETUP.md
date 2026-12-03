# Hướng dẫn cấu hình Google Sheets (chỉ đọc)

Google Sheets dùng **chỉ để load dữ liệu lên website** — không ghi, không lưu đơn hàng.

## 1. Sheet 1 — Danh sách sản phẩm (`gid=0`)

15 cột ở dòng 1 (hỗ trợ cả tiếng Việt lẫn tiếng Anh):

| Cột gợi ý | Ý nghĩa | Ví dụ |
|---|---|---|
| `ten_san_pham` (hoặc `name`) | Tên sản phẩm | `Vòng nguyệt quế Evergreen` |
| `slug` | Đường dẫn URL (bỏ trống thì tự tạo từ tên) | `vong-nguyet-que-evergreen` |
| `danh_muc` (hoặc `category`) | Danh mục để lọc & hiển thị | `Giáng sinh` |
| `gia` (hoặc `price_vnd`) | Giá bán VNĐ | `690000` |
| `gia_goc` (hoặc `compare_at_price_vnd`) | Giá gạch ngang (nếu có) | `790000` |
| `ton_kho` (hoặc `stock_quantity`) | Số lượng còn trong kho | `18` |
| `hinh_anh` (hoặc `primary_image`) | Đường dẫn ảnh | `/assets/images/placeholders/product-evergreen-wreath.jpg` |
| `anh_phu` (hoặc `gallery_images`) | Nhiều ảnh, ngăn cách bằng dấu `\|` | `/a.jpg\|/b.jpg` |
| `kich_thuoc` (hoặc `variant_label`) | Nhãn kích thước / quy cách | `Đường kính 40 cm` |
| `mo_ta_ngan` (hoặc `short_description`) | Mô tả ngắn | `Một chút xanh của rừng thông...` |
| `mo_ta` (hoặc `description`) | Chi tiết sản phẩm | `Lá thông nhân tạo cao cấp...` |
| `noi_bat` (hoặc `is_featured`) | Hiện trên Trang chủ (`true`/`false`) | `true` |
| `nhan` (hoặc `badge`) | Nhãn góc ảnh (`BAN CHAY`, `MOI`...) | `BAN CHAY` |
| `trang_thai` (hoặc `status`) | `active` hoặc `inactive` | `active` |
| `thu_tu` (hoặc `sort_order`) | Thứ tự hiển thị | `1` |

> **Thêm sản phẩm mới:** thêm 1 dòng vào Sheet 1 → lưu → website tự hiện sau tối đa 30 giây.
> Không cần sửa code, không cần deploy lại.

Trang `/collections` tự phân trang (8 sản phẩm/trang, đổi bằng `PRODUCTS_PER_PAGE`).

## 2. Sheet 2 — Thông tin chuyển khoản

1 dòng dữ liệu (hoặc dạng 2 cột `key` / `value`):

| `ten_ngan_hang` | `ma_ngan_hang` | `stk` | `chu_tai_khoan` | `email_nhan_don` |
|---|---|---|---|---|
| `TPBank` | `TPBank` | `01828811502` | `Ngo Thanh Loc` | `email-cua-ban@gmail.com` |

- `ma_ngan_hang` dùng để tạo QR VietQR/SePay: `Vietcombank`, `MBBank`, `Techcombank`, `ACB`, `BIDV`, `TPBank`, `VPBank`, `VietinBank`...
- Bỏ trống `ma_ngan_hang` → hệ thống lấy `ten_ngan_hang`.
- `email_nhan_don` là nơi nhận thông báo đơn hàng (ghi đè `ORDER_NOTIFY_EMAIL` trong `.env`).
- QR được tạo tự động:
  `https://qr.sepay.vn/img?acc=<stk>&bank=<ma_ngan_hang>&amount=<tong>&des=<ma thanh toan>`

## 3. Lấy link CSV từ Google Sheets

1. **File → Share → Publish to web**.
2. Chọn **Sheet 1** → định dạng **Comma-separated values (.csv)** → copy link → dán vào `GOOGLE_SHEET_PRODUCTS_CSV_URL`.
3. Chọn **Sheet 2** → tương tự → dán vào `GOOGLE_SHEET_BANK_CSV_URL`.
4. Link có dạng:
   ```
   https://docs.google.com/spreadsheets/d/e/<token>/pub?output=csv&gid=<gid>
   ```
   `gid=0` là Sheet 1. `gid` của Sheet 2 lấy từ URL khi bạn chuyển sang tab đó.
5. Refresh ngay sau khi sửa Sheet: `POST /api/v1/sheets/refresh`.

### Cách 2 — Spreadsheet ID + GID

```env
GOOGLE_SHEET_ID=1AbCdEfGhIjKlMnOp...
GOOGLE_SHEET_PRODUCTS_GID=0
GOOGLE_SHEET_BANK_GID=413818447
```

## 4. Nội dung site (hero, story, SEO...)

Mặc định nằm trong code: **`src/config/site-content.ts`** — sửa trực tiếp file này.

Muốn chuyển sang Google Sheet: tạo tab thứ 3 với 2 cột `content_key` / `content_value`,
rồi điền `GOOGLE_SHEET_CONTENT_CSV_URL`. Giá trị trong sheet **ghi đè** giá trị trong code.

| Nhóm | Keys |
|---|---|
| Thuong hieu | `brand_name`, `brand_tagline`, `announcement_text`, `footer_description` |
| Hero | `hero_eyebrow`, `hero_title`, `hero_subtitle`, `hero_cta_text`, `hero_micro_caption`, `hero_image`, `hero_card_title`, `hero_card_subtitle` |
| Cau chuyen | `story_eyebrow`, `story_title`, `story_body`, `story_cta_text`, `story_image` |
| Van chuyen | `free_shipping_threshold_vnd`, `standard_shipping_fee_vnd`, `shipping_policy` |
| Lien he | `contact_email`, `support_hours` |
| SEO | `home_seo_title`, `home_seo_description` |

## 5. Nhận đơn hàng qua email

Đơn hàng **không** được ghi vào file hay Google Sheet — hệ thống gửi email cho bạn.

### Cách A — Gmail SMTP (miễn phí)

1. Bật **2-Step Verification** cho tài khoản Google.
2. Tạo **App Password**: https://myaccount.google.com/apppasswords → 16 ký tự.
3. Thêm vào `.env`:
   ```env
   ORDER_NOTIFY_EMAIL=email-nhan-don-cua-ban@gmail.com
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=email-nhan-don-cua-ban@gmail.com
   SMTP_PASS=16-ky-tu-app-password
   SMTP_FROM=Merry & Gather <email-nhan-don-cua-ban@gmail.com>
   ```

### Cách B — Resend

```env
RESEND_API_KEY=re_xxxxxxxxxxxx
SMTP_FROM=orders@yourdomain.com   # domain đã verify trong Resend
ORDER_NOTIFY_EMAIL=email-nhan-don-cua-ban@gmail.com
```

### Email gửi khi nào?

| Thời điểm | Nội dung email |
|---|---|
| Khách bấm **Đặt hàng** | Đơn hàng mới + thông tin khách + sản phẩm + tổng tiền |
| Khách bấm **Đã chuyển tiền** | Nhắc bạn kiểm tra tài khoản ngân hàng |
| SePay webhook khớp mã đơn | Thông báo đã nhận tiền tự động (cần `SEPAY_WEBHOOK_SECRET`) |

> Chưa cấu hình email → hệ thống in đơn ra **console** (server log) làm dự phòng.