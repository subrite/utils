import { draftMode, cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { SanityClient, VisualEditing } from 'next-sanity';
import type { HistoryRefresh } from '@sanity/visual-editing';
import { validatePreviewUrl } from '@sanity/preview-url-secret';
import { NextResponse } from 'next/server';

export async function DisableDraftModeButton({ className }: { className: string }) {
  const { isEnabled } = await draftMode();

  return (
    isEnabled && (
      // eslint-disable-next-line @next/next/no-html-link-for-pages
      <a className={className} href="/api/draft-mode/disable">
        Disable preview mode
      </a>
    )
  );
}

export async function Editing() {
  const { isEnabled } = await draftMode();

  const refresh = async (payload: HistoryRefresh) => {
    'use server';
    // Guard against a bad actor attempting to revalidate the page
    if (!isEnabled) {
      return;
    }
    if (payload.source === 'manual') {
      revalidatePath('/', 'layout');
    }
    // Only revalidate on mutations if the route doesn't have loaders or preview-kit
    if (payload.source === 'mutation' && !payload.livePreviewEnabled) {
      revalidatePath('/', 'layout');
    }
  };
  return isEnabled && <VisualEditing zIndex={1000} refresh={refresh} />;
}

export async function disableDraftMode(request: Request) {
  const draft = await draftMode();
  draft.disable();

  const cookiesMap = await cookies();
  cookiesMap.delete('__prerender_bypass');

  return NextResponse.redirect(new URL('/', request.url));
}

export async function enableDraftMode(sanityClient: SanityClient, request: Request) {
  if (!process.env.SANITY_API_TOKEN) {
    return new Response('Missing environment variable SANITY_API_TOKEN', {
      status: 500,
    });
  }

  try {
    const { isValid, redirectTo = '/' } = await validatePreviewUrl(sanityClient, request.url);

    if (!isValid) {
      throw new Error('Invalid preview URL');
    }
    console.log('Enabling draft mode');
    const draft = await draftMode();
    draft.enable();

    const cookiesMap = await cookies();
    const draftCookie = cookiesMap.get('__prerender_bypass');

    cookiesMap.set('__prerender_bypass', draftCookie?.value as string, {
      httpOnly: true,
      sameSite: 'none',
      secure: true,
      path: '/',
    });
    console.log('Redirecting to', redirectTo);
    const redirect = new URL(redirectTo, request.url);
    return Response.redirect(redirect.toString());
  } catch (error: any) {
    console.error('Error enabling draft mode', error?.message || error);
    return new Response('Error enabling draft mode', { status: 500 });
  }
}
