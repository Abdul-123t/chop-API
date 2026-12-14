import { redirect } from '@/lib/http/responses';
import { apiRoute } from '@/lib/http/route';
import { googleOAuth } from '@/modules/customers/google.oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const next = new URL(request.url).searchParams.get('next');
  try {
    return redirect(googleOAuth.startUrl(next));
  } catch (error) {
    return redirect(googleOAuth.failureRedirect(error instanceof Error ? error.message : 'Google sign-in failed.'));
  }
});
