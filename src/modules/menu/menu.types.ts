import type { MenuOption } from '@/modules/menu/menu.options';

export interface MenuCategoryDto {
  id: string;
  name: string;
  position: number;
}

export interface MenuItemDto {
  id: string;
  categoryId: string | null;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  foodType: string | null;
  options: MenuOption[];
  servingInfo: string;
  available: boolean;
  position: number;
}

export interface VendorMenu {
  categories: MenuCategoryDto[];
  items: MenuItemDto[];
}
