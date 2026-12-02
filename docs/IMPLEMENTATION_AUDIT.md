# IMPLEMENTATION_AUDIT.md — Merry & Gather Store

## 1. Repository Audit (Phase 0)

- **Audit date:** 2026-12-02
- **Workspace path:** `E:\Work\ThankGiving`
- **Initial workspace state:** Only `project.md` existed in the repository. No `package.json`, `apps/`, `scripts/`, `data/`, or `store_data_all_in_one.csv` existed yet.
- **Runtime verified:** Node.js `v24.14.1`, npm `11.12.1`.

## 2. Architecture Decisions (Aligned with `project.md`)

- **Frontend:** Static HTML5 + modular CSS3 (custom properties, zero CSS frameworks) + Vanilla JavaScript ES Modules (`type="module"`).
- **Data source:** Single CSV file at `data/store_data_all_in_one.csv` using the exact 42-column schema defined in `project.md` Section 4.2, encoded in UTF-8 with BOM (`\uFEFF`) and RFC-4180 quoting.
- **Static build:** Node.js ESM scripts (`scripts/validate-csv.mjs`, `scripts/build-static-pages.mjs`, `scripts/generate-sitemap.mjs`) generate `apps/web/` static HTML pages from `data/store_data_all_in_one.csv`.
- **Security & data isolation:** Only `product` (`status=active`), `category` (`status=active`), and `site_content` (`status=active`) records are read during frontend static generation. `order`, `order_item`, `payment`, and customer fields are never emitted to static build output, and raw CSV is kept outside `apps/web/`.

## 3. CSV Schema Verification (42 Columns)

Header columns verified against `project.md` Section 4.2:

1. `record_type`, `record_id`, `parent_id`, `status`
2. `slug`, `name`, `category`, `short_description`, `description`
3. `price_vnd`, `compare_at_price_vnd`, `sku`, `quantity`, `stock_quantity`
4. `is_featured`, `is_new`, `is_bestseller`, `badge`
5. `primary_image`, `gallery_images`, `sort_order`
6. `customer_name`, `customer_phone`, `customer_email`
7. `shipping_address`, `shipping_note`
8. `subtotal_vnd`, `shipping_fee_vnd`, `discount_vnd`, `total_vnd`
9. `payment_method`, `payment_status`, `payment_code`
10. `sepay_transaction_id`, `sepay_reference_code`, `paid_at`
11. `content_key`, `content_value`, `seo_title`, `seo_description`
12. `created_at`, `updated_at`

## 4. Planned Files for Phases 0–2

- `package.json`, `.gitignore`, `.env.example`, `README.md`
- `data/store_data_all_in_one.csv` — Single source of truth populated with the categories, products, and editorial copy from the 3 reference designs.
- `scripts/lib/csv.mjs` — RFC-4180 CSV parser/stringifier & schema validator.
- `scripts/validate-csv.mjs` — CLI validator for CSV header, uniqueness, prices, booleans, and timestamps.
- `scripts/build-static-pages.mjs` — Generates Home (`index.html`), Product Detail pages (`products/<slug>/index.html`), Collection/Catalog (`collections/index.html`), Cart (`cart/index.html`), Checkout (`checkout/index.html`), Payment placeholder (`payment/index.html`), and `404.html`.
- `scripts/generate-sitemap.mjs` — Generates `sitemap.xml` and `robots.txt`.
- `apps/web/assets/css/` — Modular stylesheets (`tokens.css`, `base.css`, `layout.css`, `components.css`, `pages.css`).
- `apps/web/assets/js/` — Vanilla ES Modules (`cart.js`, `main.js`, `product-detail.js`, `checkout.js`).
- `apps/web/assets/images/placeholders/` — Placeholder product & lifestyle images used during UI development until official shop photography is supplied.

## 5. Identified Gaps / Items Pending Shop Owner Input

- Official brand logo mark, real product/lifestyle photography, legal contact phone/address, shipping/return policy details, and SePay bank account/credentials (Phase 3–4).
- Checkout currently validates client-side and summarizes orders locally in Phase 2; live order creation (`POST /api/v1/orders`) and SePay QR verification (`POST /api/v1/webhooks/sepay`) are deferred to Phase 3 & Phase 4 (NestJS backend).
