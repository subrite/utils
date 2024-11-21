/*
 * We include this to make sure fetch can be used outside of Next.js context
 */
declare global {
  interface RequestInit {
    next?: {
      revalidate?: number | false;
      tags?: string[];
    };
  }
}

export {}; // Ensures this is treated as a module
