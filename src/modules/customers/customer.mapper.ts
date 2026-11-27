import type { Customer, CustomerAddress } from '@/generated/prisma/client';
import type { CustomerAddressDto, CustomerDto } from '@/modules/customers/customer.types';

export function toCustomerDto(customer: Customer): CustomerDto {
  return {
    id: customer.id,
    fullName: customer.fullName,
    email: customer.email ?? '',
    phone: customer.phone,
    preferredArea: customer.preferredArea,
    createdAt: customer.createdAt.toISOString(),
  };
}

export function toAddressDto(address: CustomerAddress): CustomerAddressDto {
  return {
    id: address.id,
    label: address.label,
    area: address.area,
    street: address.street,
    building: address.building ?? '',
    landmark: address.landmark,
    directions: address.directions ?? '',
    isDefault: address.isDefault,
  };
}
