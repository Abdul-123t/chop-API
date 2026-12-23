import type { Prisma, Vendor } from '@/generated/prisma/client';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors';
import { publishAdminEvent, publishVendorEvent } from '@/lib/realtime/publish';
import { removeStoredUrls } from '@/lib/storage/storage';
import { parseWith } from '@/lib/validation';
import { toVendorProfile } from '@/modules/vendors/vendor.mapper';
import { isReadyToPublish, readinessChecklist } from '@/modules/vendors/vendor.readiness';
import { profileUpdateSchema, type ProfileUpdate } from '@/modules/vendors/vendor.schema';
import { vendorsRepository } from '@/modules/vendors/vendors.repository';

export type ImageSlot = 'logo' | 'cover';

async function describe(vendor: Vendor) {
  const available = await vendorsRepository.countAvailableItems(vendor.id);
  const checklist = readinessChecklist(vendor, available);
  return { vendor: toVendorProfile(vendor), checklist, readyToPublish: isReadyToPublish(checklist) };
}

function toUpdateData(update: ProfileUpdate): Prisma.VendorUpdateInput {
  const { hours, ...rest } = update;
  return { ...rest, ...(hours ? { hours: hours as unknown as Prisma.InputJsonValue } : {}) };
}

export const vendorsService = {
  describe,

  async update(vendor: Vendor, input: unknown) {
    const update = parseWith(profileUpdateSchema, input, 'Check the highlighted fields.');

    if (update.email && (await vendorsRepository.emailTaken(update.email, vendor.id))) {
      throw new ConflictError('Another vendor already uses this email.');
    }

    if (update.published === true) {
      const merged = { ...vendor, ...update, hours: update.hours ?? vendor.hours } as Vendor;
      const checklist = readinessChecklist(merged, await vendorsRepository.countAvailableItems(vendor.id));
      const missing = checklist.filter((item) => !item.done).map((item) => item.label.toLowerCase());
      if (missing.length > 0) throw new ValidationError(`Before going live: ${missing.join(', ')}.`);
    }

    const updated = await vendorsRepository.update(vendor.id, toUpdateData(update));
    if (!updated) throw new NotFoundError('Vendor account not found.');

    const removed = [
      update.logoUrl === null ? vendor.logoUrl : null,
      update.coverUrl === null ? vendor.coverUrl : null,
    ];
    await removeStoredUrls(removed);
    await publishVendorEvent(vendor.id, 'vendor.updated');
    await publishAdminEvent('vendors.changed', vendor.id);
    return describe(updated);
  },

  async setImage(vendor: Vendor, slot: ImageSlot, url: string) {
    const previous = slot === 'logo' ? vendor.logoUrl : vendor.coverUrl;
    const updated = await vendorsRepository.update(vendor.id, slot === 'logo' ? { logoUrl: url } : { coverUrl: url });
    if (!updated) throw new NotFoundError('Vendor account not found.');
    await removeStoredUrls([previous]);
    await publishVendorEvent(vendor.id, 'vendor.updated');
    await publishAdminEvent('vendors.changed', vendor.id);
    return describe(updated);
  },
};
