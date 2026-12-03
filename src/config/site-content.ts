/**
 * Site content that is NOT part of the product catalog.
 *
 * The Google Sheet is read-only and only supplies products (Sheet 1) and bank
 * details (Sheet 2). Everything else — hero copy, story section, SEO, contact
 * info, shipping policy — lives here so it can be edited directly in code.
 *
 * To move any of these into Google Sheets later, set the matching
 * `GOOGLE_SHEET_CONTENT_CSV_URL` env var and the sheet value wins.
 */

export const SITE_CONTENT: Record<string, string> = {
  // ---- Brand ----
  brand_name: 'merry & gather',
  brand_tagline: 'TRANG TRÍ CHO NHỮNG ĐIỀU Ý NGHĨA',
  announcement_text:
    'Một mùa trao gửi yêu thương  •  Miễn phí vận chuyển cho đơn từ 800.000đ',
  footer_description:
    'Những món đồ nhỏ. Những mùa lễ đáng nhớ.\nĐược chọn bằng sự tinh tế, gửi đi bằng yêu thương.',

  // ---- Hero ----
  hero_eyebrow: 'THE SEASON OF TOGETHERNESS',
  hero_title: 'Nhà thêm ấm,\nlễ thêm thương.',
  hero_subtitle:
    'Từ bàn tiệc Thanksgiving đến góc nhỏ Giáng sinh, để mỗi khoảnh khắc sum vầy đều thật đặc biệt.',
  hero_cta_text: 'Khám phá mùa lễ',
  hero_micro_caption: 'Bộ sưu tập Giáng sinh 2026 — chỉ 4 món, mỗi món một câu chuyện.',
  hero_image: '/assets/images/placeholders/hero-christmas-table.jpg',
  hero_card_title: 'Holiday collection',
  hero_card_subtitle: 'Những điều đẹp nhất đang chờ',

  // ---- Story section ----
  story_eyebrow: 'GATHER MOMENTS, GIVE THANKS',
  story_title: 'Điều đẹp nhất của mùa lễ? Là được ở bên nhau.',
  story_body:
    'Chúng tôi tin rằng mùa lễ không phải là những món quà lớn, mà là những chi tiết nhỏ được chuẩn bị chỉn chu — một cây nến thơm, một vòng quế treo cửa, một lời nhắn viết tay. Mỗi món đồ tại Merry & Gather đều được chọn với tâm huyết để bạn gửi đi trọn vẹn tình yêu thương.',
  story_cta_text: 'Câu chuyện Merry & Gather',
  story_image: '/assets/images/placeholders/collection-thanksgiving.jpg',

  // ---- Shipping & contact ----
  free_shipping_threshold_vnd: '800000',
  standard_shipping_fee_vnd: '30000',
  shipping_policy:
    'Đơn hàng được đóng gói và gửi trong 1–2 ngày làm việc. Giao hàng tiêu chuẩn 2–4 ngày trên toàn quốc. Miễn phí vận chuyển cho đơn từ 800.000đ.',
  contact_email: 'hello@merryandgather.vn',
  support_hours: '9:00–18:00 mỗi ngày',

  // ---- SEO ----
  home_seo_title: 'Merry & Gather — Trang trí nhà cửa & Quà tặng mùa lễ',
  home_seo_description:
    'Sản phẩm trang trí Giáng sinh, bàn tiệc Thanksgiving, nến thơm và hộp quà tặng tinh tế tại Merry & Gather.',
};
