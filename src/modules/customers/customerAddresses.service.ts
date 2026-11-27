import type { Customer } from '@/generated/prisma/client';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { parseWith } from '@/lib/validation';
import { toAddressDto } from '@/modules/customers/customer.mapper';
import { customerAddressSchema, customerAddressUpdateSchema, customerIdSchema } from '@/modules/customers/customer.schema';
import { customersRepository } from '@/modules/customers/customers.repository';

const MAX_ADDRESSES = 10;

export const customerAddressesService = {
  async list(customer: Customer) {
    return (await customersRepository.listAddresses(customer.id)).map(toAddressDto);
  },

  async create(customer: Customer, input: unknown) {
    const data = parseWith(customerAddressSchema, input, 'Check the address details.');
    if ((await customersRepository.countAddresses(customer.id)) >= MAX_ADDRESSES) {
      throw new ValidationError(`You can save up to ${MAX_ADDRESSES} addresses.`);
    }
    return toAddressDto(await customersRepository.createAddress({ ...data, customerId: customer.id }));
  },

  async update(customer: Customer, idInput: string, input: unknown) {
    const id = parseWith(customerIdSchema, idInput, 'Address not found.');
    if (!(await customersRepository.findAddress(customer.id, id))) throw new NotFoundError('Address not found.');
    const data = parseWith(customerAddressUpdateSchema, input, 'Check the address details.');
    return toAddressDto(await customersRepository.updateAddress(customer.id, id, data));
  },

  async remove(customer: Customer, idInput: string) {
    const id = parseWith(customerIdSchema, idInput, 'Address not found.');
    if (!(await customersRepository.deleteAddress(customer.id, id))) throw new NotFoundError('Address not found.');
  },
};
