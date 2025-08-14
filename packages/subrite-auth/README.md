# @skavl-media/subrite-auth

A robust library for integrating authentication with Subrite and Next.js applications. Provides seamless session management, hooks, and utilities for both client and server environments.

[![npm version](https://img.shields.io/npm/v/@skavl-media/subrite-auth.svg)](https://www.npmjs.com/package/@skavl-media/subrite-auth)

---

## Features

- 🔒 Easy integration with Subrite and Next.js (App Router)
- ⚡ Server and client authentication helpers
- 🪝 React hooks for login, logout, session, and access checks
- 🛡️ TypeScript support
- 🧩 Simple setup for SSR and API routes
- 🧪 Built-in support for NextAuth

---

## Table of Contents

- [Installation](#installation)
- [Peer Dependencies](#peer-dependencies)
- [Quickstart](#quickstart)
- [Usage](#usage)
  - [Environment Variables](#environment-variables)
  - [Optional Environment Variables](#optional-environment-variables)
  - [Mandatory Configuration](#mandatory-configuration)
  - [Auth Check Page](#auth-check-page)
  - [Sign Out Callback Page](#sign-out-callback-page)
  - [Helper Hooks](#helper-hooks)
  - [Server Side Rendering](#server-side-rendering)
- [API Exports](#api-exports)
- [Troubleshooting](#troubleshooting)
- [Bug Reports](#bug-reports)

---

## Installation

```bash
npm install @skavl-media/subrite-auth
```

### Peer Dependencies

This package requires the following peer dependencies:

```bash
npm install next@^15.0.0 next-auth@4.24.11 react@^19
```

---

## Quickstart

1. Install and set env variables (see below)

2. Add `app/api/auth/[...nextauth]/route.ts` using `getAuthConfig`

3. Wrap `app/layout.tsx` with `SessionContextProviders` and hydrate server session via `getServerAuth`

4. Create `app/auth-check/page.tsx` and `app/auth-check/signout/page.tsx`

5. Use `useLoginUrl`, `useSignupUrl`, and `useLogOutUrl` to link buttons

You should now be able to sign in/out and access `useAuth()` on client and `getServerAuth()` on server.

---

## Usage

### Environment Variables

Set up the required following environment variables to be present. You can set them in your `.env` file.

```env
NEXT_PUBLIC_SUBRITE_URL="https://minside.your-subrite-url.com"
NEXT_PUBLIC_SUBRITE_CLIENT_ID="your-subrite-client-id"
SUBRITE_CLIENT_SECRET="your-subrite-client-secret"
SUBRITE_API_URL="https://api.subrite.no"
NEXT_PUBLIC_NEXTAUTH_URL="http://localhost:3010" # Your Next.js application URL
NEXTAUTH_SECRET="your-nextauth-secret"
```

### Optional Environment Variables

```env
# Enable verbose auth logging
AUTH_DEBUG="false"

# Control Googlebot access bypass (defaults to true if not set)
ENABLE_GOOGLEBOT_BYPASS="true"

# For profile fetch caching and token refresh behavior
SUBRITE_PROFILE_INFO_REVALIDATE="60"
SUBRITE_REFRESH_FAILURE_COOLDOWN_MS="30000"
SUBRITE_REFRESH_AHEAD_MINUTES="10"

# Content channels mapping used by `getChannels()` utility
# Example: "video:1|_type:4|default:5"
NEXT_PUBLIC_CONTENT_CHANNELS=""

# Default reference fallback for checkout params when current path is '/'
# If not provided, '/hjem' will be used. Can also be passed per call to useCheckoutParams.
NEXT_PUBLIC_CHECKOUT_REFERENCE_FALLBACK="/hjem"
```

### Mandatory Configuration

#### 1. NextAuth API Route

Create or update `app/api/auth/[...nextauth]/route.ts`:

```typescript
import NextAuth, { NextAuthOptions } from 'next-auth';
import { getAuthConfig } from '@skavl-media/subrite-auth';

const handler = NextAuth(getAuthConfig() as NextAuthOptions);

export { handler as GET, handler as POST };
```

#### 2. Root Layout

In your `app/layout.tsx`:

```tsx
import { getServerAuth } from '@skavl-media/subrite-auth';
import { SessionContextProviders } from '@skavl-media/subrite-auth/components';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { session } = await getServerAuth();
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/images/favicon.ico" type="image/png" />
      </head>
      <body>
        <SessionContextProviders session={session}>{children}</SessionContextProviders>
      </body>
    </html>
  );
}
```

---

### Auth Check Page

Create a page at `app/auth-check/page.tsx`:

```tsx
'use client';

import { useAuthCheck } from '@skavl-media/subrite-auth/hooks';

export default function AuthCheck() {
  useAuthCheck();

  return (
    <div>
      <p>Checking authentication...</p>
    </div>
  );
}
```

### Sign Out Callback Page

Create a page at `app/auth-check/signout/page.tsx`:

```tsx
'use client';

import { useSignOut } from '@skavl-media/subrite-auth/hooks';

export default function SignOut() {
  useSignOut();

  return (
    <div className="flex items-center justify-center">
      <h1 className="text-center">Logging out...</h1>
    </div>
  );
}
```

---

## Helper Hooks

### Login and Logout URLs

Get the login and logout URLs using the `useLoginUrl` and `useLogOutUrl` hooks:

```tsx
import { useAuth, useLoginUrl, useLogOutUrl } from '@skavl-media/subrite-auth/hooks';

export default function Header() {
  const { isLoggedIn } = useAuth();
  const loginUrl = useLoginUrl();
  const logOutUrl = useLogOutUrl();

  return (
    <header>
      {isLoggedIn ? (
        <>
          <a href={logOutUrl}>Log out</a>
          <a href={process.env.NEXT_PUBLIC_SUBRITE_URL}>My Page</a>
        </>
      ) : (
        <a href={loginUrl}>Log in</a>
      )}
    </header>
  );
}
```

### Signup URL

Use the `useSignupUrl` hook to direct users to signup flow and return to your app:

```tsx
import { useSignupUrl } from '@skavl-media/subrite-auth/hooks';

export function SignupButton() {
  const signupUrl = useSignupUrl();
  return <a href={signupUrl}>Create account</a>;
}
```

### Client-Side Authentication Info

Get user authentication info on the client side using the `useAuth` hook:

```tsx
'use client';
import { useAuth } from '@skavl-media/subrite-auth/hooks';

export default function Content() {
  const { session, user, hasAccess, isAdmin, isActiveSubscriber, checkPackage, checkProduct } =
    useAuth();

  return (
    <div>
      <h1>Welcome {user?.name}</h1>
      <p>Has access: {hasAccess ? 'Yes' : 'No'}</p>
      <p>Is admin: {isAdmin ? 'Yes' : 'No'}</p>
      <p>Is active subscriber: {isActiveSubscriber ? 'Yes' : 'No'}</p>
      <p>Check package: {checkPackage(123) ? 'Yes' : 'No'}</p>
      <p>Check product: {checkProduct(456) ? 'Yes' : 'No'}</p>
      <p>Session: {JSON.stringify(session)}</p>
    </div>
  );
}
```

### Adding CTA/Checkout Link Search Parameters

For adding cta/checkout link search parameters, use the `useCheckoutParams` hook. This will return a URLSearchParams string with the necessary parameters to redirect to the checkout page.

Signature:

```ts
useCheckoutParams(onCheckoutUrl?: string, fallbackReference?: string)
```

- `onCheckoutUrl`: the path on your app to route back to when checkout completes (default: `/auth-check`).
- `fallbackReference`: used when the current path is `/` and the `reference` param is not present. If omitted, the hook will use `process.env.NEXT_PUBLIC_CHECKOUT_REFERENCE_FALLBACK` or fall back to `/hjem`.

```tsx
import { useCheckoutParams } from '@skavl-media/subrite-auth/hooks';

export function CtaButton({ link }: { link: string }) {
  // Example: set a custom fallback when current path is '/'
  const subriteParams = useCheckoutParams('/auth-check', '/home');
  const linkURL = new URL(link);
  linkURL.search = subriteParams.toString();

  return <a href={linkURL.toString()}>Buy this subscription</a>;
}
```

---

## Server Side Rendering

Get user authentication info on the server side using the `getServerAuth` function. This will return a `Session` object with the necessary information to check if the user is authenticated and has access to the page.

```tsx
import { getServerAuth } from '@skavl-media/subrite-auth';

async function ServerContent() {
  const { session, user, hasAccess, isAdmin, isActiveSubscriber, checkPackage, checkProduct } =
    await getServerAuth();

  return (
    <div>
      <h1>Welcome {user?.name}</h1>
      <p>Has access: {hasAccess ? 'Yes' : 'No'}</p>
      <p>Is admin: {isAdmin ? 'Yes' : 'No'}</p>
      <p>Is active subscriber: {isActiveSubscriber ? 'Yes' : 'No'}</p>
      <p>Check package: {checkPackage(123) ? 'Yes' : 'No'}</p>
      <p>Check product: {checkProduct(456) ? 'Yes' : 'No'}</p>
      <p>Session: {JSON.stringify(session)}</p>
    </div>
  );
}
```

## API Exports

Most used exports:

- `getServerAuth()`, `getServerSession()`
- `getAuthConfig()`
- Hooks: `useAuth()`, `useAuthCheck()`, `useLoginUrl()`, `useSignupUrl()`, `useLogOutUrl()`, `useSignOut()`, `useCheckoutParams()`
- Components: `SessionContextProviders`
- Types: `SubriteUser`, `Session`, `JWT`

See `src/index.ts` for the full list, including utilities like `getChannels()`.

## Troubleshooting

- Invalid env var / config errors: ensure all required vars in the Environment Variables section are set. Missing or empty values throw explicit errors.
- Login redirects back to `/auth-check` repeatedly: verify `NEXT_PUBLIC_NEXTAUTH_URL` matches the actual site origin (including port) and that your NextAuth route is correctly configured.
- Content channels parsing error: set `NEXT_PUBLIC_CONTENT_CHANNELS` using the format `key:number|key:number` (e.g., `video:1|default:5`).
- Dev cookies over HTTP: keep `NODE_ENV=development` to allow non-secure cookies locally. In production (`NODE_ENV=production`) secure cookies are used.
- Googlebot or Draft Mode access: by default, Googlebot bypass is enabled unless `ENABLE_GOOGLEBOT_BYPASS="false"`. Draft Mode (`next/headers` `draftMode()`) grants limited access for previews.

## Bug Reports

If you encounter any bugs or issues, please report them in the [issues page](https://github.com/skavl-media/utils/issues).
