import { Controller, Get, Param, Query } from '@nestjs/common';
import { ProductsService } from './products.service';

@Controller('api/v1')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('products')
  async listProducts(
    @Query('category') category?: string,
    @Query('featured') featured?: string
  ) {
    const products = await this.productsService.findAll(category, featured);
    return { products };
  }

  @Get('products/:slug')
  async getProduct(@Param('slug') slug: string) {
    return this.productsService.findOneBySlug(slug);
  }

  @Get('categories')
  async listCategories() {
    const categories = await this.productsService.findCategories();
    return { categories };
  }

  @Get('site-content')
  async getSiteContent() {
    return this.productsService.findSiteContent();
  }
}
