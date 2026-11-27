import { NotFoundError } from '@/lib/errors';
import { parseWith } from '@/lib/validation';
import { toPublicSummary, toPublicVendor } from '@/modules/vendors/vendor.mapper';
import { slugSchema } from '@/modules/vendors/vendor.schema';
import { vendorsRepository } from '@/modules/vendors/vendors.repository';

export const storefrontService = {
  async list() {
    const now = new Date();
    const vendors = await vendorsRepository.listPublic();
    return vendors.map((vendor) => toPublicSummary(vendor, now));
  },

  async vendor(slugInput: string) {
    const slug = parseWith(slugSchema, slugInput, 'Vendor not found.');
    const vendor = await vendorsRepository.findPublicWithMenu(slug);
    if (!vendor) throw new NotFoundError('This vendor is not on CHOP yet.');
    return toPublicVendor(vendor, vendor.categories, vendor.items);
  },
};
