import { z } from 'zod';
import { weekHoursSchema } from '@/modules/vendors/vendor.hours';

const text = (max: number) => z.string().trim().max(max);

const optionalText = (max: number) =>
  text(max)
    .optional()
    .transform((value) => (value === undefined ? undefined : value || null));

const naira = (max: number) => z.number().int('Use whole naira amounts.').min(0).max(max);

export const profileUpdateSchema = z
  .object({
    businessName: text(80).min(2, 'Business name is too short.'),
    tagline: optionalText(100),
    description: optionalText(600),
    category: text(60).min(2),
    area: text(60).min(2),
    address: optionalText(200),
    locations: z.array(text(60).min(1)).max(10),
    socialLink: z
      .union([z.url('Enter a full link starting with https://').max(300), z.literal('')])
      .optional()
      .transform((value) => (value === undefined ? undefined : value || null)),
    email: z
      .union([z.email('Enter a valid email address.').max(254), z.literal('')])
      .optional()
      .transform((value) => (value === undefined ? undefined : value.trim().toLowerCase() || null)),
    hours: weekHoursSchema,
    offersDelivery: z.boolean(),
    offersPickup: z.boolean(),
    deliveryFee: naira(100_000),
    minimumOrder: naira(1_000_000),
    prepTimeMinutes: z.number().int().min(5).max(240),
    paymentNote: optionalText(400),
    vendorType: optionalText(60),
    deliveryAreas: z.array(z.enum(['ijebu-ode', 'ijagun'])).max(2),
    deliveryConditions: optionalText(300),
    pickupInstructions: optionalText(300),
    bankName: optionalText(80),
    accountNumber: z
      .union([z.string().trim().regex(/^\d{10}$/, 'Account number must be 10 digits.'), z.literal('')])
      .optional()
      .transform((value) => (value === undefined ? undefined : value || null)),
    accountName: optionalText(120),
    acceptingOrders: z.boolean(),
    published: z.boolean(),
    logoUrl: z.null(),
    coverUrl: z.null(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

export const adminVendorUpdateSchema = z
  .object({ suspended: z.boolean() })
  .strict();

export const createVendorFromEntrySchema = z.object({
  entryId: z.string().trim().regex(/^CHOP-V-[0-9a-f-]{36}$/i, 'Choose a vendor application.'),
});

export const vendorIdSchema = z.string().trim().min(1).max(64);

export const slugSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,60}$/, 'Vendor not found.');
