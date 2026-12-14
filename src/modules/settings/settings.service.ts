import type { Prisma } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { publishAdminEvent } from '@/lib/realtime/publish';
import { parseWith } from '@/lib/validation';
import { isPaymentsConfigured } from '@/lib/payments/flutterwave';
import { isGoogleConfigured } from '@/modules/customers/google.oauth';
import { DEFAULT_SETTINGS, platformSettingsSchema, settingsUpdateSchema, type PlatformSettings } from '@/modules/settings/settings.schema';

const KEY = 'platform';
const CACHE_MS = 15_000;

let cached: { value: PlatformSettings; at: number } | null = null;

async function load(): Promise<PlatformSettings> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  const row = await getDb().platformSetting.findUnique({ where: { key: KEY } });
  const parsed = platformSettingsSchema.partial().safeParse(row?.value ?? {});
  const value = { ...DEFAULT_SETTINGS, ...(parsed.success ? parsed.data : {}) };
  cached = { value, at: Date.now() };
  return value;
}

export const settingsService = {
  get: load,

  async update(input: unknown, updatedBy: string) {
    const update = parseWith(settingsUpdateSchema, input, 'Check the settings.');
    const next = { ...(await load()), ...update };
    await getDb().platformSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, value: next as unknown as Prisma.InputJsonValue, updatedBy },
      update: { value: next as unknown as Prisma.InputJsonValue, updatedBy },
    });
    cached = { value: next, at: Date.now() };
    await publishAdminEvent('settings.updated');
    return { settings: next, paymentsConfigured: isPaymentsConfigured() };
  },

  async publicConfig() {
    const settings = await load();
    return {
      serviceFee: settings.serviceFee,
      payOnDelivery: settings.payOnDeliveryEnabled,
      onlinePayment: settings.onlinePaymentEnabled && isPaymentsConfigured(),
      orderingPaused: settings.orderingPaused,
      announcement: settings.announcement,
      supportWhatsapp: settings.supportWhatsapp,
      supportEmail: settings.supportEmail,
      googleSignIn: isGoogleConfigured(),
    };
  },
};
