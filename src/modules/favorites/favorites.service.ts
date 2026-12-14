import type { Customer } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { NotFoundError } from '@/lib/errors';
import { parseWith } from '@/lib/validation';
import { menuIdSchema } from '@/modules/menu/menu.schema';
import { slugSchema } from '@/modules/vendors/vendor.schema';

const PUBLIC_VENDOR = { published: true, suspended: false, passwordHash: { not: null } } as const;

export const favoritesService = {
  async list(customer: Customer) {
    const [vendors, items] = await Promise.all([
      getDb().customerFavorite.findMany({ where: { customerId: customer.id }, include: { vendor: { select: { slug: true } } } }),
      getDb().savedMenuItem.findMany({ where: { customerId: customer.id }, select: { menuItemId: true } }),
    ]);
    return { vendorSlugs: vendors.map((entry) => entry.vendor.slug), menuItemIds: items.map((entry) => entry.menuItemId) };
  },

  async setVendor(customer: Customer, slugInput: string, saved: boolean) {
    const slug = parseWith(slugSchema, slugInput, 'Vendor not found.');
    const vendor = await getDb().vendor.findFirst({ where: { slug, ...PUBLIC_VENDOR }, select: { id: true } });
    if (!vendor) throw new NotFoundError('This vendor is not on CHOP.');
    if (saved) {
      await getDb().customerFavorite.upsert({
        where: { customerId_vendorId: { customerId: customer.id, vendorId: vendor.id } },
        create: { customerId: customer.id, vendorId: vendor.id },
        update: {},
      });
    } else {
      await getDb().customerFavorite.deleteMany({ where: { customerId: customer.id, vendorId: vendor.id } });
    }
    return this.list(customer);
  },

  async setItem(customer: Customer, idInput: string, saved: boolean) {
    const id = parseWith(menuIdSchema, idInput, 'Dish not found.');
    const item = await getDb().menuItem.findFirst({ where: { id, vendor: PUBLIC_VENDOR }, select: { id: true } });
    if (!item) throw new NotFoundError('This dish is no longer on CHOP.');
    if (saved) {
      await getDb().savedMenuItem.upsert({
        where: { customerId_menuItemId: { customerId: customer.id, menuItemId: id } },
        create: { customerId: customer.id, menuItemId: id },
        update: {},
      });
    } else {
      await getDb().savedMenuItem.deleteMany({ where: { customerId: customer.id, menuItemId: id } });
    }
    return this.list(customer);
  },
};
