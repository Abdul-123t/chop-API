import { redirect } from '@/lib/http/responses';
import { apiRoute } from '@/lib/http/route';
import { googleOAuth } from '@/modules/customers/google.oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const params = new URL(request.url).searchParams;
  if (params.get('error')) return redirect(googleOAuth.failureRedirect('Google sign-in was cancelled.'));
  try {
    return redirect(await googleOAuth.finish(params.get('code'), params.get('state')));
  } catch (error) {
    return redirect(googleOAuth.failureRedirect(error instanceof Error ? error.message : 'Google sign-in failed.'));
  }
});
