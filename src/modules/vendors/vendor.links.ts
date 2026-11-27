import { getEnv } from '@/config/env';

export function vendorPublicUrl(slug: string): string {
  return `${getEnv().FRONTEND_URL}/v/${slug}`;
}

export function vendorPortalUrl(path = ''): string {
  const env = getEnv();
  return `${env.FRONTEND_URL}${env.VENDOR_PATH}${path}`;
}

export function vendorSetupUrl(token: string): string {
  return vendorPortalUrl(`/setup?token=${encodeURIComponent(token)}`);
}

export function orderTrackingUrl(orderId: string): string {
  return `${getEnv().FRONTEND_URL}/order/${orderId}`;
}
