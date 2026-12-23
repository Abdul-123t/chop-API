import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { parseWith } from '@/lib/validation';
import { phoneKey } from '@/modules/waitlist/waitlist.mapper';

const lookupLimiter = createRateLimiter(10 * 60 * 1000, 15);

const lookupSchema = z.object({
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((value) => value.replace(/\D/g, '').length >= 10, 'Enter the WhatsApp number you applied with.'),
});

const STATUS = {
  REGISTERED: 'pending',
  PENDING_REVIEW: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
} as const;

export const applicationStatusService = {
  async lookup(input: unknown, clientIp: string) {
    lookupLimiter.enforce(clientIp);
    const { phone } = parseWith(lookupSchema, input);
    const entry = await getDb().waitlistEntry.findUnique({
      where: { type_phoneKey: { type: 'VENDOR', phoneKey: phoneKey(phone) } },
      include: { vendor: true, account: true },
    });
    if (!entry) return { application: null };
    return {
      application: {
        reference: entry.id,
        businessName: entry.vendor?.businessName ?? '',
        status: STATUS[entry.status],
        submittedAt: entry.createdAt.toISOString(),
        accountReady: Boolean(entry.account),
        feedback: entry.applicantFeedback ?? '',
      },
    };
  },
};
