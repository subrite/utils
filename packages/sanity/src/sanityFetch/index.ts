import 'server-only';

import { QueryOptions, QueryParams } from '@sanity/client';
import { draftMode } from 'next/headers';
import sanityClient from '../client';

async function sanityFetch<QueryResponse>({
  query,
  params = {},
  revalidate = 60,
  tags = [],
}: {
  query: string;
  params?: QueryParams;
  revalidate?: number | false;
  tags?: string[];
}) {
  const draftModeStatus = await draftMode();
  const isDraftMode = draftModeStatus.isEnabled;
  const token = process.env.SANITY_API_TOKEN;
  if (!process.env.NEXT_PUBLIC_SANITY_STUDIO_URL || process.env.NEXT_PUBLIC_SANITY_DATASET) {
    throw new Error(
      'Missing environment variables NEXT_PUBLIC_SANITY_STUDIO_URL and NEXT_PUBLIC_SANITY_DATASET',
    );
  }
  if (isDraftMode && !token) {
    throw new Error('Missing environment variable SANITY_API_TOKEN');
  }

  let dynamicRevalidate = revalidate;
  if (isDraftMode) {
    // Do not cache in Draft Mode
    dynamicRevalidate = 0;
  } else if (tags.length) {
    // Cache indefinitely if tags supplied, purge with revalidateTag()
    dynamicRevalidate = false;
  }

  return sanityClient.fetch<QueryResponse>(query, params, {
    ...(isDraftMode &&
      ({
        token: token,
        perspective: 'previewDrafts',
        stega: {
          enabled: true,
          studioUrl: `${process.env.NEXT_PUBLIC_SANITY_STUDIO_URL}/${process.env.NEXT_PUBLIC_SANITY_DATASET}`,
        },
      } satisfies QueryOptions)),
    next: {
      revalidate: dynamicRevalidate,
      tags,
    },
  });
}

export default sanityFetch;
