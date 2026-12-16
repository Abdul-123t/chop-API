import { getEnv } from '@/config/env';
import { ServiceUnavailableError } from '@/lib/errors';
import { safeEqual } from '@/lib/security/signing';

export interface PaymentLinkInput {
  reference: string;
  amount: number;
  redirectUrl: string;
  customer: { email: string; name: string; phone: string };
  title: string;
  description: string;
}

export interface VerifiedTransaction {
  id: string;
  reference: string;
  status: string;
  amount: number;
  currency: string;
  raw: unknown;
}

export function isPaymentsConfigured(): boolean {
  return Boolean(getEnv().FLUTTERWAVE_SECRET_KEY);
}

function requireKey(): string {
  const key = getEnv().FLUTTERWAVE_SECRET_KEY;
  if (!key) throw new ServiceUnavailableError('Online payment is not available yet. Choose pay on delivery.');
  return key;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${getEnv().FLUTTERWAVE_API_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${requireKey()}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const data = (await response.json().catch(() => null)) as { status?: string; message?: string; data?: unknown } | null;
  if (!response.ok || !data || data.status !== 'success') {
    console.error('[payments] Flutterwave error.', response.status, data?.message);
    throw new ServiceUnavailableError('We could not reach the payment service. Please try again.');
  }
  return data.data as T;
}

export const flutterwave = {
  async createPaymentLink(input: PaymentLinkInput): Promise<string> {
    const data = await call<{ link: string }>('/payments', {
      method: 'POST',
      body: JSON.stringify({
        tx_ref: input.reference,
        amount: input.amount,
        currency: 'NGN',
        redirect_url: input.redirectUrl,
        customer: { email: input.customer.email, name: input.customer.name, phonenumber: input.customer.phone },
        customizations: { title: input.title, description: input.description },
      }),
    });
    return data.link;
  },

  async verifyTransaction(transactionId: string): Promise<VerifiedTransaction> {
    const data = await call<{ id: number; tx_ref: string; status: string; amount: number; currency: string }>(
      `/transactions/${encodeURIComponent(transactionId)}/verify`
    );
    return { id: String(data.id), reference: data.tx_ref, status: data.status, amount: data.amount, currency: data.currency, raw: data };
  },

  async verifyByReference(reference: string): Promise<VerifiedTransaction> {
    const data = await call<{ id: number; tx_ref: string; status: string; amount: number; currency: string }>(
      `/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`
    );
    return { id: String(data.id), reference: data.tx_ref, status: data.status, amount: data.amount, currency: data.currency, raw: data };
  },

  async refund(transactionId: string, amount: number): Promise<void> {
    await call(`/transactions/${encodeURIComponent(transactionId)}/refund`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    });
  },

  verifyWebhook(signature: string | null): boolean {
    const expected = getEnv().FLUTTERWAVE_WEBHOOK_HASH;
    return Boolean(expected && signature && safeEqual(signature, expected));
  },
};
