import type { Customer, CustomerAddress, Prisma } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { phoneKey } from '@/modules/waitlist/waitlist.mapper';
import { USERNAME_PATTERN } from '@/modules/customers/customer.schema';

export const customersRepository = {
  findById(id: string): Promise<Customer | null> {
    return getDb().customer.findUnique({ where: { id } });
  },

  findByEmail(email: string): Promise<Customer | null> {
    return getDb().customer.findUnique({ where: { email: email.trim().toLowerCase() } });
  },

  findByGoogleId(googleId: string): Promise<Customer | null> {
    return getDb().customer.findUnique({ where: { googleId } });
  },

  findByIdentifier(identifier: string): Promise<Customer | null> {
    const value = identifier.trim().toLowerCase().replace(/^@/, '');
    if (value.includes('@')) return getDb().customer.findUnique({ where: { email: value } });
    if (/[a-z_]/.test(value) && USERNAME_PATTERN.test(value)) return getDb().customer.findUnique({ where: { username: value } });
    const key = phoneKey(value);
    return key ? getDb().customer.findUnique({ where: { phoneKey: key } }) : Promise.resolve(null);
  },

  async usernameTaken(username: string, exceptId?: string): Promise<boolean> {
    const found = await getDb().customer.findUnique({ where: { username }, select: { id: true } });
    return Boolean(found && found.id !== exceptId);
  },

  create(data: Prisma.CustomerCreateInput): Promise<Customer> {
    return getDb().customer.create({ data });
  },

  update(id: string, data: Prisma.CustomerUpdateInput): Promise<Customer> {
    return getDb().customer.update({ where: { id }, data });
  },

  async claimGuestOrders(customerId: string, email: string): Promise<number> {
    const result = await getDb().order.updateMany({
      where: { customerId: null, customerEmail: email.trim().toLowerCase() },
      data: { customerId },
    });
    return result.count;
  },

  listAddresses(customerId: string): Promise<CustomerAddress[]> {
    return getDb().customerAddress.findMany({
      where: { customerId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  },

  countAddresses(customerId: string): Promise<number> {
    return getDb().customerAddress.count({ where: { customerId } });
  },

  async createAddress(data: Prisma.CustomerAddressUncheckedCreateInput): Promise<CustomerAddress> {
    return getDb().$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.customerAddress.updateMany({ where: { customerId: data.customerId }, data: { isDefault: false } });
      }
      return tx.customerAddress.create({ data });
    });
  },

  findAddress(customerId: string, id: string): Promise<CustomerAddress | null> {
    return getDb().customerAddress.findFirst({ where: { id, customerId } });
  },

  async updateAddress(customerId: string, id: string, data: Prisma.CustomerAddressUpdateInput): Promise<CustomerAddress> {
    return getDb().$transaction(async (tx) => {
      if (data.isDefault === true) {
        await tx.customerAddress.updateMany({ where: { customerId, NOT: { id } }, data: { isDefault: false } });
      }
      return tx.customerAddress.update({ where: { id }, data });
    });
  },

  async deleteAddress(customerId: string, id: string): Promise<boolean> {
    const result = await getDb().customerAddress.deleteMany({ where: { id, customerId } });
    return result.count > 0;
  },
};
