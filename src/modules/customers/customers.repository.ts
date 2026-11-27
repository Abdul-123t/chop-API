import type { Customer, CustomerAddress, Prisma } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { phoneKey } from '@/modules/waitlist/waitlist.mapper';

export const customersRepository = {
  findById(id: string): Promise<Customer | null> {
    return getDb().customer.findUnique({ where: { id } });
  },

  findByIdentifier(identifier: string): Promise<Customer | null> {
    const value = identifier.trim().toLowerCase();
    if (value.includes('@')) return getDb().customer.findUnique({ where: { email: value } });
    const key = phoneKey(value);
    return key ? getDb().customer.findUnique({ where: { phoneKey: key } }) : Promise.resolve(null);
  },

  create(data: Prisma.CustomerCreateInput): Promise<Customer> {
    return getDb().customer.create({ data });
  },

  update(id: string, data: Prisma.CustomerUpdateInput): Promise<Customer> {
    return getDb().customer.update({ where: { id }, data });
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
