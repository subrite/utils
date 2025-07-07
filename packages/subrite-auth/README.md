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
- [Usage](#usage)
  - [Environment Variables](#environment-variables)
  - [Mandatory Configuration](#mandatory-configuration)
  - [Auth Check Page](#auth-check-page)
  - [Sign Out Callback Page](#sign-out-callback-page)
  - [Helper Hooks](#helper-hooks)
  - [Server Side Rendering](#server-side-rendering)
- [Contributing](#contributing)
- [License](#license)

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
      <p>Check package: {checkPackage('packageId') ? 'Yes' : 'No'}</p>
      <p>Check product: {checkProduct('productId') ? 'Yes' : 'No'}</p>
      <p>Session: {JSON.stringify(session)}</p>
    </div>
  );
}
```

### Adding CTA/Checkout Link Search Parameters

For adding cta/checkout link search parameters, you can use the `useCheckoutParams` hook. This will return a URLSearchParams object with the necessary parameters to redirect to the checkout page.

```tsx
import { useCheckoutParams } from '@skavl-media/subrite-auth/hooks';

export function CtaButton({ link }: { link: string }) {
  const subriteParams = useCheckoutParams();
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
      <p>Check package: {checkPackage('packageId') ? 'Yes' : 'No'}</p>
      <p>Check product: {checkProduct('productId') ? 'Yes' : 'No'}</p>
      <p>Session: {JSON.stringify(session)}</p>
    </div>
  );
}
```

## Bug Reports

If you encounter any bugs or issues, please report them in the [issues page](https://github.com/skavl-media/utils/issues).
