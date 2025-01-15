'use server';

import { draftMode } from 'next/headers';
import { defineLive, SanityClient, VisualEditing } from 'next-sanity';
import { defineEnableDraftMode } from 'next-sanity/draft-mode';

export async function Editing() {
  const { isEnabled } = await draftMode();
  return isEnabled && <VisualEditing zIndex={1000} />;
}

export function enableDraftMode(sanityClient: SanityClient) {
  if (!process.env.SANITY_API_TOKEN) {
    return new Response('Missing environment variable SANITY_API_TOKEN', {
      status: 500,
    });
  }

  return defineEnableDraftMode({
    client: sanityClient,
  });
}
