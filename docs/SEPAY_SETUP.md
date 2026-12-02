# Hướng dẫn cấu hình QR Thanh toán (SePay) & Gửi Email Đơn hàng

Tài liệu tham khảo chính thức từ SePay (`sepay.vn` / `docs.sepay.vn`):

## 1. Tạo mã QR động theo từng đơn hàng
- Endpoint ảnh QR động chuẩn SePay/VietQR:
  `https://qr.sepay.vn/img?acc={SEPAY_ACCOUNT_NUMBER}&bank={SEPAY_BANK_CODE}&amount={AMOUNT}&des={PAYMENT_CODE}`
  *(hoặc `https://img.sepay.vn/img?...`)*
- Mỗi đơn hàng có `payment_code` riêng (ví dụ `MG261202A1B2`) và số tiền `total_vnd` do server tính từ CSV.
- Nếu chưa cấu hình `SEPAY_ACCOUNT_NUMBER` và `SEPAY_BANK_CODE` trong `.env`, giao diện sẽ hiển thị khung QR mẫu thay cho ảnh VietQR thật.

## 2. Cấu hình biến môi trường (`.env`)
Sao chép `.env.example` thành `.env` ở thư mục gốc và điền thông tin tài khoản nhận tiền + email:

```env
SEPAY_BANK_CODE=MBBank
SEPAY_ACCOUNT_NUMBER=0123456789
SEPAY_ACCOUNT_NAME=NGUYEN VAN A
SEPAY_WEBHOOK_SECRET=your_sepay_webhook_apikey

# Email nhận thông báo đơn hàng cho chủ shop
ORDER_NOTIFY_EMAIL=email-cua-ban@gmail.com

# Cách 1: Gửi qua Gmail SMTP (App Password 16 ký tự)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=email-gui@gmail.com
SMTP_PASS=xxxx_xxxx_xxxx_xxxx

# Cách 2: Hoặc gửi qua Resend API (không cần SMTP)
# RESEND_API_KEY=re_xxxxxxxxx
```

## 3. Webhook SePay tự động (tùy chọn bổ sung)
- Trên `my.sepay.vn` -> **Tích hợp Webhooks** -> **+ Thêm webhook**:
  - URL nhận webhook: `https://<domain-api>/api/v1/webhooks/sepay`
  - Sự kiện: **Có tiền vào**
  - Phương thức xác thực: **API Key** (`Authorization: Apikey <SEPAY_WEBHOOK_SECRET>`)
- Backend kiểm tra header `Authorization`, `transferType === "in"`, khớp `payment_code`, kiểm tra `transferAmount >= total_vnd` và chống trùng lặp theo `id` giao dịch SePay.

## 4. Quy trình khách tự bấm "Đã chuyển tiền"
1. Khách điền thông tin tại `/checkout/` và bấm **Đặt hàng**.
2. Server lưu đơn hàng vào `data/store_data_all_in_one.csv` (`payment_status = PENDING`) và mở **Popup QR** (cũng có thể mở ở `/payment/?orderId=...`).
3. Khách quét QR chuyển khoản và bấm **Đã chuyển tiền**.
4. Server cập nhật `payment_status = CUSTOMER_CONFIRMED` và gửi email chi tiết đơn hàng tới `ORDER_NOTIFY_EMAIL` để bạn đối soát.
