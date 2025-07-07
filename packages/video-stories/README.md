# @skavl-media/video-stories

Easily display, navigate, and customize video stories in your **Next.js** applications. This package provides a flexible, embeddable video story carousel with full-screen support, theming, and lazy loading.

> **Note:** This package is designed specifically for Next.js and relies on Next.js routing features. **It only supports videos hosted on [Mux](https://mux.com/).** However, we can add support for other video providers in the future.

## Table of Contents

- [Features](#features)
- [Installation](#installation)
- [Next.js Routing Requirement](#nextjs-routing-requirement)
- [Usage](#usage)
  - [1. Basic Usage](#1-basic-usage)
  - [2. Customizing Theme](#2-customizing-theme)
  - [3. Lazy Loading Stories](#3-lazy-loading-stories)
  - [4. Types](#4-types)
  - [5. Using with Sanity](#5-using-with-sanity)
- [Props](#props)
- [Types](#types)
- [Peer Dependencies](#peer-dependencies)
- [Environment Variables](#environment-variables)
- [Demo](#demo)

## Features

- **Display video stories**: Show a list or carousel of video stories with preview and full-screen modes.
- **Full-screen experience**: Seamless transition between preview and immersive full-screen playback.
- **Custom theming**: Easily adjust colors and sizing to match your brand.
- **Lazy loading**: Load more stories on demand for performance and scalability.
- **Navigation controls**: Next/previous navigation, keyboard, and touch support.
- **Link buttons**: Add call-to-action buttons to each story.
- **Mux video support**: Only Mux-hosted videos are supported for playback and analytics.

## Demo

- [Demo Website](https://matpaaminutter.no)
- [Demo Full-screen](https://matpaaminutter.no/stories)

## Installation

Install with your favorite package manager:

```bash
pnpm add @skavl-media/video-stories
# or
yarn add @skavl-media/video-stories
# or
npm install @skavl-media/video-stories
```

## Next.js Routing Requirement

**Important:** This package relies on Next.js routing. To ensure that single story pages (e.g., `/stories/[slug]`) do not return a 404, you must add a rewrite rule in your Next.js configuration to route all story slugs to the main stories page.

Add the following to your `next.config.js`:

```js
// next.config.js
module.exports = {
  async rewrites() {
    return [
      {
        source: '/stories/:slug*',
        destination: '/stories', // Must match your defaultPathname
      },
    ];
  },
};
```

- Replace `/stories` with your actual `defaultPathname` if different.
- This ensures that navigating directly to a single story (e.g., `/stories/my-story`) will render the story carousel and not a 404 page.

## Usage

### 1. Basic Usage

```tsx
import Stories from '@skavl-media/video-stories';

const initialStories = [
  {
    _id: '1',
    _createdAt: '2024-01-01T00:00:00Z',
    title: 'Welcome Story',
    slug: 'welcome',
    previewVideo: {
      asset: { playbackId: 'previewId', assetId: 'assetId', filename: 'preview.mp4' },
    },
    video: {
      asset: { playbackId: 'mainId', assetId: 'assetId', filename: 'main.mp4' },
    },
    linkButton: {
      text: 'Learn More',
      url: 'https://example.com',
      newTab: true,
      color: 'primary',
      position: 'bottom',
    },
  },
  // ...more stories
];

export default function Page() {
  return <Stories defaultPathname="/stories" initialStories={initialStories} mode="manual" />;
}
```

### 2. Customizing Theme

You can customize the appearance by passing a `theme` prop:

```tsx
<Stories
  defaultPathname="/stories"
  initialStories={initialStories}
  mode="manual"
  theme={{
    primaryColor: '#FF5733',
    secondaryColor: '#FFFFFF',
    storyMinWidth: '200px',
    storyMaxWidth: '350px',
  }}
/>
```

### 3. Lazy Loading Stories

Enable lazy loading by setting `mode="auto"` and providing a `getStories` function:

```tsx
<Stories
  defaultPathname="/stories"
  initialStories={initialStories}
  mode="auto"
  sliceLimit={10} // Number of stories to load per batch
  getStories={async ({ from, to }) => {
    // Fetch stories from your API
    const response = await fetch(`/api/stories?from=${from}&to=${to}`);
    return response.json();
  }}
/>
```

### 4. Types

All types are exported from the package. Example:

```ts
import type { StoryProps, VideStory, VideoStories, ThemeType } from '@skavl-media/video-stories';
```

### 5. Using with Sanity

If you use [Sanity](https://www.sanity.io/) as your CMS, you can fetch stories and slugs as shown below:

```ts
import { fetchVideoStoriesQuery, fetchVideoStoryQuery } from '@/queries/videoStory';
import { sanityFetch } from '@/sanity/live';
import { FetchVideoStoriesQueryResult } from '@/types/sanity.types';
import { headers } from 'next/headers';

export async function getSlug() {
  const headersList = await headers();
  const pathname = headersList.get('x-req-url');
  const isFullMode = pathname && pathname.split('/').length > 2;
  const slug = isFullMode ? pathname.split('/')?.pop() : null;
  return slug;
}

/**
 * Get stories from sanity, if slug is provided, get the story with the slug as well
 */
export async function getStories({
  from,
  to,
  slug,
}: {
  from?: number;
  to?: number;
  slug?: string | null;
}): Promise<FetchVideoStoriesQueryResult> {
  'use server';

  let stories: FetchVideoStoriesQueryResult = [];

  if (!Number.isInteger(from) && !Number.isInteger(to)) {
    throw new Error('from and to must be provided');
  }
  const { data } = await sanityFetch({
    query: fetchVideoStoriesQuery,
    params: { from, to },
    tags: ['videoStory'],
  });
  if (data) {
    stories = data;
  }
  if (slug) {
    const hasSlug = stories.find((story) => story.slug === slug);
    if (hasSlug) {
      return stories;
    }
    const { data } = await sanityFetch({
      query: fetchVideoStoryQuery,
      params: { slug },
      tags: ['videoStory'],
    });
    if (data) {
      stories.unshift(data);
    }
  }
  return stories;
}
```

And in your component or page:

```ts
const slug = await getSlug();
let initialVideoStories = null;
switch (mode) {
  case 'auto': {
    initialVideoStories = await getStories({
      from: 0,
      to: sliceLimit,
      slug,
    });
    break;
  }
  default:
    initialVideoStories = videoStories;
    break;
}
```

Pass `initialVideoStories` to the `Stories` component as `initialStories`.

## Props

| Prop              | Type                                            | Required | Description                                                     |
| ----------------- | ----------------------------------------------- | -------- | --------------------------------------------------------------- |
| `defaultPathname` | `string`                                        | Yes      | The base pathname for the stories route.                        |
| `initialStories`  | `VideoStories`                                  | Yes      | The initial list of stories to display.                         |
| `mode`            | `'auto' \| 'manual'`                            | Yes      | Loading mode: `'manual'` for static, `'auto'` for lazy loading. |
| `sliceLimit`      | `number`                                        | No       | Number of stories to load per batch (for lazy loading).         |
| `theme`           | `Partial<ThemeType>`                            | No       | Custom theme settings (colors, min/max width).                  |
| `getStories`      | `({ from, to, slug }) => Promise<VideoStories>` | No       | Function to fetch more stories (required for `auto` mode).      |

## Types

```ts
export type ThemeType = {
  primaryColor: string;
  secondaryColor: string;
  storyMinWidth: string;
  storyMaxWidth: string;
};

export type VideStory = {
  _id: string;
  _createdAt: string;
  title: string | null;
  slug: string | null;
  previewVideo: {
    asset: {
      playbackId: string | null;
      assetId: string | null;
      filename: string | null;
    } | null;
  } | null;
  video: {
    asset: {
      playbackId: string | null;
      assetId: string | null;
      filename: string | null;
    } | null;
  } | null;
  linkButton?: {
    text?: string;
    url?: string;
    newTab?: boolean;
    color?: 'primary' | 'secondary';
    position?: 'top' | 'bottom' | 'center';
  } | null;
};

export type VideoStories = VideStory[];

export type StoryProps = {
  sliceLimit?: number;
  defaultPathname: string;
  initialStories: VideoStories;
  theme?: Partial<ThemeType>;
  mode: 'auto' | 'manual';
  getStories?: ({
    from,
    to,
    slug,
  }: {
    from?: number;
    to?: number;
    slug?: string;
  }) => Promise<VideoStories>;
};
```

## Peer Dependencies

This package requires the following peer dependencies in your project:

- `react` ^19.0.0
- `react-dom` ^19.0.0
- `next` ^15.1.0
- `@types/react`, `@types/react-dom`, `@types/node` (for TypeScript)

## Environment Variables

If you use Mux for video playback analytics, set the following environment variable:

- `MUX_ENV_KEY` or `NEXT_PUBLIC_MUX_ENV_KEY`: Your Mux environment key for monitoring and analytics.

---

For more advanced usage, see the source code and type definitions in the `src/` directory.
