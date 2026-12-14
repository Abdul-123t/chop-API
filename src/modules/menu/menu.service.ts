import type { Prisma, Vendor } from '@/generated/prisma/client';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { publishVendorEvent } from '@/lib/realtime/publish';
import { getStorage, removeStoredUrls } from '@/lib/storage/storage';
import { parseWith } from '@/lib/validation';
import { toCategoryDto, toItemDto } from '@/modules/menu/menu.mapper';
import { withIds } from '@/modules/menu/menu.options';
import { menuRepository } from '@/modules/menu/menu.repository';
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  itemCreateSchema,
  itemUpdateSchema,
  menuIdSchema,
} from '@/modules/menu/menu.schema';
import type { VendorMenu } from '@/modules/menu/menu.types';

const MAX_CATEGORIES = 30;
const MAX_ITEMS = 300;

function id(value: string): string {
  return parseWith(menuIdSchema, value, 'Menu entry not found.');
}

function assertOwnImage(url: string | null | undefined): void {
  if (!url) return;
  const storage = getStorage();
  if (!storage || !storage.ownsUrl(url)) throw new ValidationError('Upload the photo through CHOP.');
}

async function assertCategory(vendorId: string, categoryId: string | null | undefined): Promise<void> {
  if (!categoryId) return;
  if (!(await menuRepository.findCategory(vendorId, categoryId))) throw new ValidationError('Choose a valid category.');
}

async function requireItem(vendor: Vendor, itemId: string) {
  const item = await menuRepository.findItem(vendor.id, id(itemId));
  if (!item) throw new NotFoundError('Menu item not found.');
  return item;
}

async function requireCategory(vendor: Vendor, categoryId: string) {
  const category = await menuRepository.findCategory(vendor.id, id(categoryId));
  if (!category) throw new NotFoundError('Category not found.');
  return category;
}

async function changed(vendor: Vendor, entityId?: string) {
  await publishVendorEvent(vendor.id, 'menu.updated', entityId);
}

export const menuService = {
  async list(vendor: Vendor): Promise<VendorMenu> {
    const { categories, items } = await menuRepository.list(vendor.id);
    return { categories: categories.map(toCategoryDto), items: items.map(toItemDto) };
  },

  async createCategory(vendor: Vendor, input: unknown) {
    const { name } = parseWith(categoryCreateSchema, input);
    if ((await menuRepository.countCategories(vendor.id)) >= MAX_CATEGORIES) {
      throw new ValidationError(`You can have up to ${MAX_CATEGORIES} categories.`);
    }
    const category = await menuRepository.createCategory(
      vendor.id,
      name,
      await menuRepository.nextCategoryPosition(vendor.id)
    );
    await changed(vendor, category.id);
    return toCategoryDto(category);
  },

  async updateCategory(vendor: Vendor, categoryId: string, input: unknown) {
    const category = await requireCategory(vendor, categoryId);
    const update = parseWith(categoryUpdateSchema, input);
    const saved = await menuRepository.updateCategory(category.id, update);
    await changed(vendor, saved.id);
    return toCategoryDto(saved);
  },

  async deleteCategory(vendor: Vendor, categoryId: string) {
    const category = await requireCategory(vendor, categoryId);
    await menuRepository.deleteCategory(category.id);
    await changed(vendor, category.id);
  },

  async createItem(vendor: Vendor, input: unknown) {
    const data = parseWith(itemCreateSchema, input, 'Check the item details.');
    if ((await menuRepository.countItems(vendor.id)) >= MAX_ITEMS) {
      throw new ValidationError(`You can have up to ${MAX_ITEMS} menu items.`);
    }
    await assertCategory(vendor.id, data.categoryId);
    assertOwnImage(data.imageUrl);
    const categoryId = data.categoryId ?? null;
    const item = await menuRepository.createItem({
      vendorId: vendor.id,
      name: data.name,
      description: data.description ?? null,
      price: data.price,
      categoryId,
      available: data.available ?? true,
      imageUrl: data.imageUrl ?? null,
      foodType: data.foodType ?? null,
      options: withIds(data.options ?? []) as unknown as Prisma.InputJsonValue,
      servingInfo: data.servingInfo ?? null,
      position: data.position ?? (await menuRepository.nextItemPosition(vendor.id, categoryId)),
    });
    await changed(vendor, item.id);
    return toItemDto(item);
  },

  async updateItem(vendor: Vendor, itemId: string, input: unknown) {
    const item = await requireItem(vendor, itemId);
    const update = parseWith(itemUpdateSchema, input, 'Check the item details.');
    await assertCategory(vendor.id, update.categoryId);
    assertOwnImage(update.imageUrl);
    const { options, ...rest } = update;
    const saved = await menuRepository.updateItem(item.id, {
      ...rest,
      ...(options ? { options: withIds(options) as unknown as Prisma.InputJsonValue } : {}),
    });
    if (update.imageUrl !== undefined && item.imageUrl && item.imageUrl !== update.imageUrl) {
      await removeStoredUrls([item.imageUrl]);
    }
    await changed(vendor, saved.id);
    return toItemDto(saved);
  },

  async deleteItem(vendor: Vendor, itemId: string) {
    const item = await requireItem(vendor, itemId);
    await menuRepository.deleteItem(item.id);
    await removeStoredUrls([item.imageUrl]);
    await changed(vendor, item.id);
  },
};
