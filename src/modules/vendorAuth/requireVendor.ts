import type { Vendor } from '@/generated/prisma/client';
import { UnauthorizedError } from '@/lib/errors';
import { bearerToken } from '@/modules/auth/requireAdmin';
import { vendorAuthService } from '@/modules/vendorAuth/vendorAuth.service';

export async function requireVendor(request: Request): Promise<Vendor> {
  const vendor = await vendorAuthService.verify(bearerToken(request));
  if (!vendor) throw new UnauthorizedError();
  return vendor;
}
