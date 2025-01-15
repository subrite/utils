import 'server-only';

import sanityClient from '../client';
import { DefinedSanityFetchType, defineLive } from 'next-sanity';

const {
  sanityFetch,
  SanityLive,
}: {
  sanityFetch: DefinedSanityFetchType;
  SanityLive: any;
} = defineLive({
  client: sanityClient,
  serverToken: process.env.SANITY_API_TOKEN,
});

export { SanityLive };
export default sanityFetch;
