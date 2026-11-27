import type { MenuCategory, MenuItem, Prisma } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';

const CATEGORY_ORDER = [{ position: 'asc' as const }, { createdAt: 'asc' as const }];

export const menuRepository = {
  async list(vendorId: string): Promise<{ categories: MenuCategory[]; items: MenuItem[] }> {
    const [categories, items] = await Promise.all([
      getDb().menuCategory.findMany({ where: { vendorId }, orderBy: CATEGORY_ORDER }),
      getDb().menuItem.findMany({ where: { vendorId }, orderBy: CATEGORY_ORDER }),
    ]);
    return { categories, items };
  },

  findCategory(vendorId: string, id: string): Promise<MenuCategory | null> {
    return getDb().menuCategory.findFirst({ where: { id, vendorId } });
  },

  async nextCategoryPosition(vendorId: string): Promise<number> {
    const last = await getDb().menuCategory.findFirst({ where: { vendorId }, orderBy: { position: 'desc' } });
    return last ? last.position + 1 : 0;
  },

  countCategories(vendorId: string): Promise<number> {
    return getDb().menuCategory.count({ where: { vendorId } });
  },

  createCategory(vendorId: string, name: string, position: number): Promise<MenuCategory> {
    return getDb().menuCategory.create({ data: { vendorId, name, position } });
  },

  updateCategory(id: string, data: Prisma.MenuCategoryUpdateInput): Promise<MenuCategory> {
    return getDb().menuCategory.update({ where: { id }, data });
  },

  deleteCategory(id: string): Promise<MenuCategory> {
    return getDb().menuCategory.delete({ where: { id } });
  },

  findItem(vendorId: string, id: string): Promise<MenuItem | null> {
    return getDb().menuItem.findFirst({ where: { id, vendorId } });
  },

  countItems(vendorId: string): Promise<number> {
    return getDb().menuItem.count({ where: { vendorId } });
  },

  async nextItemPosition(vendorId: string, categoryId: string | null): Promise<number> {
    const last = await getDb().menuItem.findFirst({ where: { vendorId, categoryId }, orderBy: { position: 'desc' } });
    return last ? last.position + 1 : 0;
  },

  createItem(data: Prisma.MenuItemUncheckedCreateInput): Promise<MenuItem> {
    return getDb().menuItem.create({ data });
  },

  updateItem(id: string, data: Prisma.MenuItemUncheckedUpdateInput): Promise<MenuItem> {
    return getDb().menuItem.update({ where: { id }, data });
  },

  deleteItem(id: string): Promise<MenuItem> {
    return getDb().menuItem.delete({ where: { id } });
  },
};
