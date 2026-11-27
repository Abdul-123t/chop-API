import type { Customer } from '@/generated/prisma/client';
import { UnauthorizedError } from '@/lib/errors';
import { bearerToken } from '@/modules/auth/requireAdmin';
import { customerAuthService } from '@/modules/customers/customerAuth.service';

export async function requireCustomer(request: Request): Promise<Customer> {
  const customer = await customerAuthService.verify(bearerToken(request));
  if (!customer) throw new UnauthorizedError();
  return customer;
}

export async function optionalCustomer(request: Request): Promise<Customer | null> {
  const token = bearerToken(request);
  return token ? customerAuthService.verify(token) : null;
}
