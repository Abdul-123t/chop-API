import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { getEnv } from '@/config/env';
import { ServiceUnavailableError, ValidationError } from '@/lib/errors';
import { issueOAuthState, readOAuthState } from '@/modules/customers/customer.tokens';
import { customersRepository } from '@/modules/customers/customers.repository';
import { sessionFor } from '@/modules/customers/customerAuth.service';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

const profileSchema = z.object({
  sub: z.string().min(1),
  email: z.email().optional(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
  given_name: z.string().optional(),
});

export function isGoogleConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function callbackUrl(): string {
  return `${getEnv().PUBLIC_API_URL}/api/customer/oauth/google/callback`;
}

function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next.slice(0, 200) : '/';
}

function requireConfig() {
  const env = getEnv();
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new ServiceUnavailableError('Google sign-in is not available yet. Use email instead.');
  }
  return { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
}

export const googleOAuth = {
  startUrl(next: string | null): string {
    const { clientId } = requireConfig();
    const state = issueOAuthState(safeNext(next), randomBytes(8).toString('hex'), getEnv().APP_SECRET);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl(),
      response_type: 'code',
      scope: 'openid email profile',
      prompt: 'select_account',
      state,
    });
    return `${AUTH_URL}?${params.toString()}`;
  },

  async finish(code: string | null, stateToken: string | null): Promise<string> {
    const env = getEnv();
    const state = stateToken ? readOAuthState(stateToken, env.APP_SECRET) : null;
    if (!code || !state) throw new ValidationError('Google sign-in expired. Please try again.');
    const { clientId, clientSecret } = requireConfig();

    const tokenResponse = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl(),
        grant_type: 'authorization_code',
      }),
    });
    const tokens = (await tokenResponse.json().catch(() => null)) as { access_token?: string } | null;
    if (!tokenResponse.ok || !tokens?.access_token) throw new ValidationError('Google sign-in failed. Please try again.');

    const profileResponse = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    const profile = profileSchema.safeParse(await profileResponse.json().catch(() => null));
    if (!profile.success) throw new ValidationError('Google did not share your profile. Please try again.');
    const { sub, email, email_verified: verified, name, given_name: given } = profile.data;
    const verifiedEmail = email && verified ? email.toLowerCase() : null;

    let customer = await customersRepository.findByGoogleId(sub);
    if (!customer && verifiedEmail) {
      const existing = await customersRepository.findByEmail(verifiedEmail);
      if (existing) customer = await customersRepository.update(existing.id, { googleId: sub, emailVerifiedAt: existing.emailVerifiedAt ?? new Date() });
    }
    if (!customer) {
      customer = await customersRepository.create({
        fullName: name || given || verifiedEmail?.split('@')[0] || 'CHOP customer',
        displayName: given ?? null,
        email: verifiedEmail,
        emailVerifiedAt: verifiedEmail ? new Date() : null,
        googleId: sub,
        lastLoginAt: new Date(),
      });
    }
    if (customer.suspended) throw new ValidationError('This account is paused. Contact CHOP support.');
    if (verifiedEmail) await customersRepository.claimGuestOrders(customer.id, verifiedEmail);

    const session = sessionFor(await customersRepository.update(customer.id, { lastLoginAt: new Date() }));
    const fragment = new URLSearchParams({ token: session.token, expiresAt: String(session.expiresAt), next: state.next });
    return `${env.FRONTEND_URL}/account/oauth#${fragment.toString()}`;
  },

  failureRedirect(message: string): string {
    const fragment = new URLSearchParams({ error: message });
    return `${getEnv().FRONTEND_URL}/account/oauth#${fragment.toString()}`;
  },
};
