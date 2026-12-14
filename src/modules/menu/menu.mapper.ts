import type { MenuCategory, MenuItem } from '@/generated/prisma/client';
import { readOptions } from '@/modules/menu/menu.options';
import type { MenuCategoryDto, MenuItemDto } from '@/modules/menu/menu.types';

export function toCategoryDto(category: MenuCategory): MenuCategoryDto {
  return { id: category.id, name: category.name, position: category.position };
}

export function toItemDto(item: MenuItem): MenuItemDto {
  return {
    id: item.id,
    categoryId: item.categoryId,
    name: item.name,
    description: item.description ?? '',
    price: item.price,
    imageUrl: item.imageUrl ?? '',
    foodType: item.foodType,
    options: readOptions(item.options),
    servingInfo: item.servingInfo ?? '',
    available: item.available,
    position: item.position,
  };
}
