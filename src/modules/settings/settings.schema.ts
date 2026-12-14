import { z } from 'zod';

export const platformSettingsSchema = z.object({
  serviceFee: z.number().int().min(0).max(10_000),
  commissionPercent: z.number().min(0).max(50),
  payOnDeliveryEnabled: z.boolean(),
  onlinePaymentEnabled: z.boolean(),
  supportWhatsapp: z.string().trim().max(20),
  supportEmail: z.union([z.email().max(254), z.literal('')]),
  orderingPaused: z.boolean(),
  announcement: z.string().trim().max(200),
});

export type PlatformSettings = z.infer<typeof platformSettingsSchema>;

export const settingsUpdateSchema = platformSettingsSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

export const DEFAULT_SETTINGS: PlatformSettings = {
  serviceFee: 0,
  commissionPercent: 0,
  payOnDeliveryEnabled: true,
  onlinePaymentEnabled: false,
  supportWhatsapp: '',
  supportEmail: '',
  orderingPaused: false,
  announcement: '',
};
