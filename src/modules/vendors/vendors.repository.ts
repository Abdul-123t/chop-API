import type { Prisma, Vendor } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { isNotFound } from '@/lib/db/errors';
import { phoneKey } from '@/modules/waitlist/waitlist.mapper';

const PUBLIC_WHERE: Prisma.VendorWhereInput = { published: true, suspended: false, passwordHash: { not: null } };

export const vendorsRepository = {
  findById(id: string): Promise<Vendor | null> {
    return getDb().vendor.findUnique({ where: { id } });
  },

  findByEntryId(entryId: string): Promise<Vendor | null> {
    return getDb().vendor.findUnique({ where: { entryId } });
  },

  findByIdentifier(identifier: string): Promise<Vendor | null> {
    const value = identifier.trim().toLowerCase();
    if (value.includes('@')) return getDb().vendor.findUnique({ where: { email: value } });
    const key = phoneKey(value);
    return key ? getDb().vendor.findUnique({ where: { phoneKey: key } }) : Promise.resolve(null);
  },

  async slugExists(slug: string): Promise<boolean> {
    return (await getDb().vendor.count({ where: { slug } })) > 0;
  },

  async emailTaken(email: string, exceptId?: string): Promise<boolean> {
    const found = await getDb().vendor.findUnique({ where: { email }, select: { id: true } });
    return Boolean(found && found.id !== exceptId);
  },

  async phoneTaken(key: string): Promise<boolean> {
    return (await getDb().vendor.count({ where: { phoneKey: key } })) > 0;
  },

  create(data: Prisma.VendorCreateInput): Promise<Vendor> {
    return getDb().vendor.create({ data });
  },

  async update(id: string, data: Prisma.VendorUpdateInput): Promise<Vendor | null> {
    try {
      return await getDb().vendor.update({ where: { id }, data });
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },

  recordLogin(id: string): Promise<Vendor> {
    return getDb().vendor.update({ where: { id }, data: { lastLoginAt: new Date() } });
  },

  countAvailableItems(vendorId: string): Promise<number> {
    return getDb().menuItem.count({ where: { vendorId, available: true } });
  },

  listPublic(): Promise<Vendor[]> {
    return getDb().vendor.findMany({ where: PUBLIC_WHERE, orderBy: [{ acceptingOrders: 'desc' }, { updatedAt: 'desc' }] });
  },

  listPublicWithMenus() {
    return getDb().vendor.findMany({
      where: PUBLIC_WHERE,
      orderBy: [{ acceptingOrders: 'desc' }, { updatedAt: 'desc' }],
      include: {
        categories: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
        items: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      },
    });
  },

  async findPublicWithMenu(slug: string) {
    const vendor = await getDb().vendor.findFirst({
      where: { ...PUBLIC_WHERE, slug },
      include: {
        categories: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
        items: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      },
    });
    return vendor;
  },
};

export type VendorsRepository = typeof vendorsRepository;
