import type { Vendor } from '@/generated/prisma/client';
import { getEnv } from '@/config/env';
import { requireEmailSender } from '@/lib/email/sender';
import { vendorAccessEmail } from '@/lib/email/templates/vendorAccess';
import { vendorSetupUrl } from '@/modules/vendors/vendor.links';
import { firstName } from '@/modules/waitlist/waitlist.mapper';
import { issueVendorSetup } from '@/modules/vendorAuth/vendor.tokens';

export function createSetupLink(vendor: Pick<Vendor, 'id' | 'tokenVersion'>) {
  const { token, expiresAt } = issueVendorSetup(vendor, getEnv().APP_SECRET);
  return { url: vendorSetupUrl(token), expiresAt };
}

export async function emailAccessLink(vendor: Vendor, kind: 'invite' | 'reset'): Promise<boolean> {
  if (!vendor.email) return false;
  const { url } = createSetupLink(vendor);
  await requireEmailSender().send({
    to: [vendor.email],
    ...vendorAccessEmail({ kind, firstName: firstName(vendor.ownerName), businessName: vendor.businessName, url }),
  });
  return true;
}
