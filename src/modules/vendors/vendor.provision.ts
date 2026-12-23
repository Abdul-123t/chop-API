import type { Prisma, Vendor, VendorProfile, WaitlistEntry } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors';
import { publishAdminEvent, publishVendorEvent } from '@/lib/realtime/publish';
import { parseWith } from '@/lib/validation';
import { DEFAULT_HOURS } from '@/modules/vendors/vendor.hours';
import { toAccountSummary } from '@/modules/vendors/vendor.mapper';
import { adminVendorUpdateSchema, createVendorFromEntrySchema, vendorIdSchema } from '@/modules/vendors/vendor.schema';
import { uniqueSlug } from '@/modules/vendors/vendor.slug';
import { vendorsRepository } from '@/modules/vendors/vendors.repository';
import { createSetupLink, emailAccessLink } from '@/modules/vendorAuth/vendorAuth.notifications';

type ApplicationEntry = WaitlistEntry & { vendor: VendorProfile };

function offersDelivery(profile: VendorProfile): boolean {
  return profile.delivers !== 'No' || profile.fulfilmentOptions.includes('Delivery');
}

function offersPickup(profile: VendorProfile): boolean {
  return profile.fulfilmentOptions.length === 0 || profile.fulfilmentOptions.includes('Pickup');
}

async function buildVendor(entry: ApplicationEntry): Promise<Prisma.VendorCreateInput> {
  const profile = entry.vendor;
  const email = entry.email && !(await vendorsRepository.emailTaken(entry.email)) ? entry.email : null;
  return {
    entry: { connect: { id: entry.id } },
    slug: await uniqueSlug(profile.businessName, vendorsRepository.slugExists),
    businessName: profile.businessName,
    ownerName: entry.fullName,
    phone: entry.whatsapp,
    phoneKey: entry.phoneKey,
    email,
    category: profile.otherCategory || profile.category,
    description: profile.businessDescription,
    area: profile.operatingLocations[0] ?? entry.area,
    address: profile.address,
    locations: profile.operatingLocations,
    socialLink: profile.socialMediaLink,
    hours: DEFAULT_HOURS as unknown as Prisma.InputJsonValue,
    offersDelivery: offersDelivery(profile),
    offersPickup: offersPickup(profile),
  };
}

async function requireVendor(idInput: string): Promise<Vendor> {
  const id = parseWith(vendorIdSchema, idInput, 'Vendor not found.');
  const vendor = await vendorsRepository.findById(id);
  if (!vendor) throw new NotFoundError('Vendor account not found.');
  return vendor;
}

async function announce(vendor: Vendor) {
  if (vendor.entryId) await publishAdminEvent('entry.updated', vendor.entryId);
  await publishAdminEvent('vendors.changed', vendor.id);
}

export const vendorProvisioning = {
  async createFromEntry(input: unknown) {
    const { entryId } = parseWith(createVendorFromEntrySchema, input);
    const entry = await getDb().waitlistEntry.findUnique({
      where: { id: entryId },
      include: { vendor: true, account: true },
    });
    if (!entry || entry.type !== 'VENDOR' || !entry.vendor) throw new NotFoundError('Vendor application not found.');
    if (entry.account) {
      return { account: toAccountSummary(entry.account), setupLink: createSetupLink(entry.account) };
    }
    if (entry.status !== 'APPROVED') throw new ValidationError('Approve this application before creating an account.');
    if (await vendorsRepository.phoneTaken(entry.phoneKey)) {
      throw new ConflictError('Another vendor account already uses this WhatsApp number.');
    }

    const vendor = await vendorsRepository.create(await buildVendor({ ...entry, vendor: entry.vendor }));
    await announce(vendor);
    return { account: toAccountSummary(vendor), setupLink: createSetupLink(vendor) };
  },

  async setupLink(idInput: string) {
    const vendor = await requireVendor(idInput);
    return { account: toAccountSummary(vendor), setupLink: createSetupLink(vendor) };
  },

  async emailLink(idInput: string) {
    const vendor = await requireVendor(idInput);
    if (!vendor.email) throw new ValidationError('This vendor has no email. Copy the link and send it on WhatsApp.');
    await emailAccessLink(vendor, vendor.passwordHash ? 'reset' : 'invite');
    return { sentTo: vendor.email };
  },

  async update(idInput: string, input: unknown) {
    const vendor = await requireVendor(idInput);
    const { suspended } = parseWith(adminVendorUpdateSchema, input);
    const updated = await vendorsRepository.update(vendor.id, { suspended });
    if (!updated) throw new NotFoundError('Vendor account not found.');
    await announce(updated);
    await publishVendorEvent(updated.id, 'vendor.updated');
    await publishAdminEvent('vendors.changed', updated.id);
    return { account: toAccountSummary(updated) };
  },
};
