import { NotFoundError } from '@/lib/errors';
import { reviewsService } from '@/modules/reviews/reviews.service';
import { parseWith } from '@/lib/validation';
import { serviceAreas } from '@/modules/vendors/vendor.areas';
import { toPublicSummary, toPublicVendor } from '@/modules/vendors/vendor.mapper';
import type { MarketplaceVendor } from '@/modules/vendors/vendor.types';
import { slugSchema } from '@/modules/vendors/vendor.schema';
import { vendorsRepository } from '@/modules/vendors/vendors.repository';

export const storefrontService = {
  async list() {
    const now = new Date();
    const vendors = await vendorsRepository.listPublic();
    return vendors.map((vendor) => toPublicSummary(vendor, now));
  },

  async marketplace(): Promise<MarketplaceVendor[]> {
    const now = new Date();
    const vendors = await vendorsRepository.listPublicWithMenus();
    return vendors.map((vendor) => ({
      ...toPublicVendor(vendor, vendor.categories, vendor.items, now),
      areas: [...new Set([...serviceAreas(vendor.area, vendor.locations), ...vendor.deliveryAreas])],
    }));
  },

  async vendor(slugInput: string) {
    const slug = parseWith(slugSchema, slugInput, 'Vendor not found.');
    const vendor = await vendorsRepository.findPublicWithMenu(slug);
    if (!vendor) throw new NotFoundError('This vendor is not on CHOP yet.');
    return toPublicVendor(vendor, vendor.categories, vendor.items);
  },

  async reviews(slugInput: string) {
    const slug = parseWith(slugSchema, slugInput, 'Vendor not found.');
    const vendor = await vendorsRepository.findPublicWithMenu(slug);
    if (!vendor) throw new NotFoundError('This vendor is not on CHOP yet.');
    return reviewsService.publicForVendor(vendor.id, 20);
  },
};
