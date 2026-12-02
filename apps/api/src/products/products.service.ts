import { Injectable, NotFoundException } from '@nestjs/common';
import { CsvStorageService } from '../csv-storage/csv-storage.service';
import { CsvRow } from '../csv-storage/csv-codec';

export interface PublicProduct {
  record_id: string;
  slug: string;
  name: string;
  category: string;
  short_description: string;
  description: string;
  price_vnd: number;
  compare_at_price_vnd: number;
  sku: string;
  stock_quantity: number;
  is_featured: boolean;
  is_new: boolean;
  is_bestseller: boolean;
  badge: string;
  primary_image: string;
  gallery_images: string[];
  sort_order: number;
}

@Injectable()
export class ProductsService {
  constructor(private readonly csvStorage: CsvStorageService) {}

  private mapProduct(row: CsvRow): PublicProduct {
    return {
      record_id: row.record_id,
      slug: row.slug,
      name: row.name,
      category: row.category,
      short_description: row.short_description,
      description: row.description,
      price_vnd: Number(row.price_vnd),
      compare_at_price_vnd: row.compare_at_price_vnd ? Number(row.compare_at_price_vnd) : 0,
      sku: row.sku,
      stock_quantity: Number(row.stock_quantity) || 0,
      is_featured: row.is_featured === 'true',
      is_new: row.is_new === 'true',
      is_bestseller: row.is_bestseller === 'true',
      badge: row.badge,
      primary_image: row.primary_image,
      gallery_images: row.gallery_images ? row.gallery_images.split('|').filter(Boolean) : [],
      sort_order: Number(row.sort_order) || 999,
    };
  }

  async findAll(category?: string, featured?: string): Promise<PublicProduct[]> {
    const rows = await this.csvStorage.readAll();
    let products = rows
      .filter((r) => r.record_type === 'product' && r.status === 'active')
      .map((r) => this.mapProduct(r))
      .sort((a, b) => a.sort_order - b.sort_order);

    if (category) {
      const target = category.trim().toLowerCase();
      products = products.filter((p) => p.category.toLowerCase() === target);
    }

    if (featured === 'true') {
      products = products.filter((p) => p.is_featured);
    }

    return products;
  }

  async findOneBySlug(slug: string): Promise<PublicProduct> {
    const rows = await this.csvStorage.readAll();
    const row = rows.find(
      (r) => r.record_type === 'product' && r.status === 'active' && r.slug === slug
    );
    if (!row) {
      throw new NotFoundException('Không tìm thấy sản phẩm.');
    }
    return this.mapProduct(row);
  }

  async findCategories() {
    const rows = await this.csvStorage.readAll();
    return rows
      .filter((r) => r.record_type === 'category' && r.status === 'active')
      .map((r) => ({
        record_id: r.record_id,
        slug: r.slug,
        name: r.name,
        short_description: r.short_description,
        primary_image: r.primary_image,
        sort_order: Number(r.sort_order) || 999,
      }))
      .sort((a, b) => a.sort_order - b.sort_order);
  }

  async findSiteContent(): Promise<Record<string, string>> {
    const rows = await this.csvStorage.readAll();
    const content: Record<string, string> = {};
    for (const r of rows) {
      if (r.record_type === 'site_content' && r.status === 'active' && r.content_key) {
        content[r.content_key] = r.content_value;
      }
    }
    return content;
  }
}
