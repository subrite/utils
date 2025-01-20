import { createClient, } from 'next-sanity';

const sanityToken = process.env.SANITY_API_TOKEN || '';

const sanityClient = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  perspective: 'published',
  useCdn: false, // set to `false` to bypass the edge cache
  apiVersion: process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2024-11-20', // use current date (YYYY-MM-DD) to target the latest API version
  token: sanityToken,
});

export default sanityClient;
import { createClient } from 'next-sanity';

