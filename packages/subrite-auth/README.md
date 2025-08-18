# @skavl-media/subrite-auth

**Subscription-based Content Access Control for Next.js Applications**

A comprehensive authentication and authorization library that seamlessly integrates Subrite's subscription platform with Next.js applications. Provides fine-grained content access control based on user subscriptions, packages, products, and permissions.

[![npm version](https://img.shields.io/npm/v/@skavl-media/subrite-auth.svg)](https://www.npmjs.com/package/@skavl-media/subrite-auth)

---

## 🎯 What is This Package?

A **subscription-based content access control system** for Next.js applications. Integrates with Subrite's platform to provide authentication and fine-grained content permissions based on user subscriptions.

## ✨ Key Features

- 🔐 **NextAuth.js + Subrite integration** with automatic token refresh
- 🛡️ **Subscription-based permissions** for packages, products, channels, podcasts
- ⚡ **React hooks** for client-side and **utilities** for server-side integration  
- 🎭 **Special access modes** for admins, SEO bots, and content preview
- 🔧 **Production-ready** with error handling, caching, and performance optimizations

---

## 🚀 Quick Start Guide

### 1. Installation

```bash
npm install @skavl-media/subrite-auth
```

### 2. Peer Dependencies

```bash
npm install next@^15.0.0 next-auth@4.24.11 react@^19
```

### 3. Environment Configuration

Create your `.env.local` file:

```env
# Required: Subrite Platform Configuration
NEXT_PUBLIC_SUBRITE_URL="https://minside.your-domain.com"
NEXT_PUBLIC_SUBRITE_CLIENT_ID="your-client-id"
SUBRITE_CLIENT_SECRET="your-client-secret"
SUBRITE_API_URL="https://api.subrite.no"

# Required: NextAuth Configuration
NEXT_PUBLIC_NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secure-random-secret"
```

### 4. NextAuth API Route

Create `app/api/auth/[...nextauth]/route.ts`:

```typescript
import NextAuth, { NextAuthOptions } from 'next-auth';
import { getAuthConfig } from '@skavl-media/subrite-auth';

const handler = NextAuth(getAuthConfig() as NextAuthOptions);
export { handler as GET, handler as POST };
```

### 5. Root Layout Setup

Update your `app/layout.tsx`:

```tsx
import { getServerAuth } from '@skavl-media/subrite-auth';
import { SessionContextProviders } from '@skavl-media/subrite-auth/components';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { session } = await getServerAuth();

  return (
    <html lang="en">
      <body>
        <SessionContextProviders session={session}>{children}</SessionContextProviders>
      </body>
    </html>
  );
}
```

### 6. Authentication Pages

Create `app/auth-check/page.tsx`:

```tsx
'use client';
import { useAuthCheck } from '@skavl-media/subrite-auth/hooks';

export default function AuthCheck() {
  useAuthCheck();
  return <div>Checking authentication...</div>;
}
```

Create `app/auth-check/signout/page.tsx`:

```tsx
'use client';
import { useSignOut } from '@skavl-media/subrite-auth/hooks';

export default function SignOut() {
  useSignOut();
  return <div>Logging out...</div>;
}
```

---

## 🎣 React Hooks API

### Primary Authentication Hook

```tsx
'use client';

import { useAuth } from '@skavl-media/subrite-auth/hooks';

export default function Dashboard() {
  const {
    // Session & User Data
    session,
    user,
    isLoggedIn,

    // Access Control Flags
    hasAccess,           // Admin OR active subscriber
    hasLimitedAccess,    // Any logged-in user
    isAdmin,             // Admin user type
    isActiveSubscriber,  // Has active subscriptions

    // Permission Checkers
    checkPackage,        // (packageId: number) => boolean
    checkProduct,        // (productId: number) => boolean
    checkProducts,       // (productIds: number[]) => boolean [NEW]
    checkChannel,        // (channelId: number) => boolean
    checkPodcast,        // (podcastId: number) => boolean
    checkConsent         // (consentId: number) => boolean
  } = useAuth();

  return (
    <div>
      <h1>Welcome {user?.fullName}</h1>
      <p>Has access: {hasAccess ? 'Yes' : 'No'}</p>
      <p>Is admin: {isAdmin ? 'Yes' : 'No'}</p>
      <p>Is active subscriber: {isActiveSubscriber ? 'Yes' : 'No'}</p>
      <p>Check package: {checkPackage(123) ? 'Yes' : 'No'}</p>
      <p>Check product: {checkProduct(456) ? 'Yes' : 'No'}</p>
      <p>Check products: {checkProducts([456, 789, 012]) ? 'Yes' : 'No'}</p>

      {/* Subscription-based Content Access */}
      {checkProduct(456) && (
        <PremiumContent />
      )}

      {/* Multi-product Access Check */}
      {checkProducts([456, 789, 012]) && (
        <ExclusiveContent />
      )}

      {/* Admin Override */}
      {isAdmin && (
        <AdminPanel />
      )}
    </div>
  );
}
```

### Navigation & URL Hooks

```tsx
'use client';

import { useLoginUrl, useLogOutUrl, useSignupUrl } from '@skavl-media/subrite-auth/hooks';

export default function Header() {
  const { isLoggedIn } = useAuth();
  const loginUrl = useLoginUrl();
  const logOutUrl = useLogOutUrl();
  const signupUrl = useSignupUrl();

  return (
    <header>
      {isLoggedIn ? (
        <a href={logOutUrl}>Log Out</a>
      ) : (
        <>
          <a href={loginUrl}>Log In</a>
          <a href={signupUrl}>Sign Up</a>
        </>
      )}
    </header>
  );
}
```

### Route Protection Hook

```tsx
'use client';
import { useAuthCheck } from '@skavl-media/subrite-auth/hooks';

export default function ProtectedPage() {
  // Automatically redirects to login if not authenticated
  useAuthCheck();

  return <div>Protected content here</div>;
}
```

### Checkout Integration Hook

```tsx
'use client';

import { useCheckoutParams } from '@skavl-media/subrite-auth/hooks';

export function SubscriptionCTA({ packageId }: { packageId: number }) {
  const checkoutParams = useCheckoutParams('/success');
  const checkoutUrl = new URL(`https://checkout.subrite.com/package/${packageId}`);
  checkoutUrl.search = checkoutParams.toString();

  return <a href={checkoutUrl.toString()}>Subscribe Now</a>;
}
```

---

## 🖥️ Server-Side Integration

### Server Components & API Routes

```tsx
import { getServerAuth } from '@skavl-media/subrite-auth';

export default async function ServerPage() {
  const {
    session,
    user,
    hasAccess,
    isAdmin,
    checkProduct,
    checkProducts
  } = await getServerAuth();

  // Protect entire page
  if (!hasAccess) {
    return <div>Access denied. Please subscribe.</div>;
  }

  // Fine-grained content control
  const hasPremiumAccess = checkProducts([101, 102, 103]);

  return (
    <div>
      <h1>Welcome {user?.fullName}</h1>
      <p>Has access: {hasAccess ? 'Yes' : 'No'}</p>
      <p>Is admin: {isAdmin ? 'Yes' : 'No'}</p>
      <p>Is active subscriber: {isActiveSubscriber ? 'Yes' : 'No'}</p>
      <p>Check package: {checkPackage(123) ? 'Yes' : 'No'}</p>
      <p>Check product: {checkProduct(456) ? 'Yes' : 'No'}</p>
      <p>Check products: {checkProducts([456, 789, 012]) ? 'Yes' : 'No'}</p>

      {hasPremiumAccess && (
        <PremiumServerContent />
      )}

      {isAdmin && (
        <AdminDashboard />
      )}
    </div>
  );
}
```

### API Route Protection

```tsx
// app/api/premium-content/route.ts
import { getServerAuth } from '@skavl-media/subrite-auth';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { hasAccess, checkProduct } = await getServerAuth();

  if (!hasAccess) {
    return NextResponse.json({ error: 'Subscription required' }, { status: 403 });
  }

  const productId = request.nextUrl.searchParams.get('productId');
  if (productId && !checkProduct(parseInt(productId))) {
    return NextResponse.json({ error: 'Product access denied' }, { status: 403 });
  }

  return NextResponse.json({
    data: 'Premium content here',
  });
}
```

---

## 🔧 Advanced Configuration

### Environment Variables

#### Required Configuration

```env
# Subrite Platform
NEXT_PUBLIC_SUBRITE_URL="https://minside.your-domain.com"
NEXT_PUBLIC_SUBRITE_CLIENT_ID="your-client-id"
SUBRITE_CLIENT_SECRET="your-client-secret"
SUBRITE_API_URL="https://api.subrite.no"

# NextAuth
NEXT_PUBLIC_NEXTAUTH_URL="https://your-domain.com"
NEXTAUTH_SECRET="your-secure-random-secret"
```

#### Optional Tuning

```env
# Session Management
AUTH_SESSION_UPDATE_AGE="7200"        # 2 hours (seconds)
AUTH_SESSION_MAX_AGE="604800"         # 7 days (seconds)
AUTH_JWT_MAX_AGE="86400"             # 24 hours (seconds)

# Token Refresh Behavior
SUBRITE_REFRESH_AHEAD_MINUTES="15"    # Refresh 15 min before expiry
SUBRITE_REFRESH_FAILURE_COOLDOWN_MS="15000"  # 15 second cooldown
AUTH_REFRESH_FAIL_THRESHOLD="2"       # Max failures before logout
AUTH_REFRESH_FAIL_WINDOW_MS="300000"  # 5 minute failure window

# Profile & Content
SUBRITE_PROFILE_INFO_REVALIDATE="60"  # Profile cache (seconds)
NEXT_PUBLIC_CONTENT_CHANNELS="video:1|podcast:2|default:3"
NEXT_PUBLIC_CHECKOUT_REFERENCE_FALLBACK="/hjem"  # Checkout fallback reference

# Debugging & Special Modes
AUTH_DEBUG="false"                    # Enable verbose logging
ENABLE_GOOGLEBOT_BYPASS="true"       # SEO access bypass
NEXT_PUBLIC_SUBRITE_ADMIN_DISABLED="false"  # Disable admin override
```

---

## 🎭 Special Access Modes

### Admin Override Mode

```tsx
'use client';

// Admin users bypass ALL permission checks
const { isAdmin, checkProduct } = useAuth();

// For admin users, this ALWAYS returns true
const hasAccess = checkProduct(999);
```

### SEO/Googlebot Mode

```tsx
// Automatic detection and full access for SEO bots
// Set ENABLE_GOOGLEBOT_BYPASS="false" to disable
```

### Preview/Draft Mode

```tsx
// In Next.js draft mode, all content is accessible
// Useful for content preview and editorial workflows
import { draftMode } from 'next/headers';

export default async function PreviewPage() {
  const { isEnabled } = draftMode();
  // When draft mode is enabled, all permissions return true
}
```

---

## 🔍 Permission System Deep Dive

### Content Types & Permission Model

| Content Type         | Check Function         | Data Source                                   | Business Logic                       |
| -------------------- | ---------------------- | --------------------------------------------- | ------------------------------------ |
| **Packages**         | `checkPackage(id)`     | `user.subscriptions[].packageId`              | Active subscription required         |
| **Products**         | `checkProduct(id)`     | `user.subscriptions[].subscriptionProducts[]` | Any active subscription with product |
| **Products (Batch)** | `checkProducts([ids])` | Same as above                                 | ANY product match (OR logic)         |
| **Channels**         | `checkChannel(id)`     | `user.contentChannels[]`                      | Direct permission assignment         |
| **Podcasts**         | `checkPodcast(id)`     | `user.podcasts[]`                             | Direct permission assignment         |
| **Consents**         | `checkConsent(id)`     | `user.consents[]`                             | Consent status = 'accepted'          |

### Permission Check Examples

```tsx
'use client';

const { checkProducts, checkPackage } = useAuth();

// Single product access
const canAccessPremiumVideo = checkProduct(123);

// Multiple product access (NEW FEATURE)
const canAccessAnyPremiumContent = checkProducts([123, 456, 789]);

// Package-based access
const hasNewsSubscription = checkPackage(1);

// Combining permissions
const canAccessExclusiveContent = hasNewsSubscription && checkProducts([100, 101]);
```

---

## 🛡️ Security & Error Handling

### Built-in Security Features

- **JWT Token Validation** with structure verification
- **Automatic Token Refresh** with exponential backoff
- **Request Coalescing** prevents duplicate API calls
- **Secure Cookie Handling** in production environments
- **CSRF Protection** via NextAuth.js
- **Origin Validation** for redirect URLs
- **Fail-Safe Access Denial** - defaults to no access on errors

### Error Recovery & Resilience

```tsx
// The package handles these scenarios automatically:
// ✅ Network failures with retry logic
// ✅ Token expiration with refresh attempts
// ✅ API rate limiting with cooldown periods
// ✅ Invalid tokens with graceful fallback
// ✅ Profile fetch failures with cached data
// ✅ Concurrent requests with coalescing
```

---

## 📊 API Reference

### Main Exports

```typescript
// Core Functions
export { getServerAuth } from './lib/getServerAuth';
export { getAuthConfig } from './lib/getAuthConfig';

// React Hooks
export {
  useAuth, // Main authentication hook
  useAuthCheck, // Route protection
  useLoginUrl, // Login URL generator
  useLogOutUrl, // Logout URL generator
  useSignupUrl, // Signup URL generator
  useSignOut, // Sign out handler
  useCheckoutParams, // Checkout integration
} from './hooks';

// Components
export { SessionContextProviders } from './components';

// Types
export type {
  SubriteUser, // User data interface
  AuthData, // useAuth() return type
  Session, // NextAuth session type
  JWT, // NextAuth JWT type
  AuthConfig, // Configuration interface
} from './types';

// Utilities
export {
  getChannels, // Content channel mapping
  isTokenExpired, // Token validation utilities
  formatAuthError, // Error formatting
  logger, // Debug logging
} from './utils';
```

---

## 🔄 Migration & Upgrade Notes

### From v1.x to v2.x

- **New Feature**: `checkProducts([ids])` for batch permission checking
- **Breaking**: Updated peer dependency requirements
- **Enhanced**: Improved error handling and retry mechanisms
- **Security**: Enhanced token validation and security measures

### Legacy Token Support

The package automatically handles migration from older token formats. No manual intervention required.

---

## 🐛 Troubleshooting

### Common Issues

| Issue                   | Cause                                | Solution                               |
| ----------------------- | ------------------------------------ | -------------------------------------- |
| **Login Loop**          | Incorrect `NEXT_PUBLIC_NEXTAUTH_URL` | Verify URL matches your domain exactly |
| **Config Errors**       | Missing environment variables        | Check all required env vars are set    |
| **Permission Denied**   | Inactive subscription                | Verify user has active subscription    |
| **Token Refresh Fails** | Network/API issues                   | Check Subrite API connectivity         |
| **Session Not Found**   | Missing SessionProvider              | Wrap app with SessionContextProviders  |

### Debug Mode

```env
AUTH_DEBUG="true"
AUTH_LOG_LEVEL="debug"
```

Enable verbose logging to diagnose authentication and permission issues.

### Health Check

```typescript
import { getConfig, isDebugMode } from '@skavl-media/subrite-auth';

// Verify configuration
const config = getConfig();
console.log('Auth config loaded:', isDebugMode());
```

---

## 🤝 Contributing & Support

### Bug Reports

If you encounter issues, please report them with:

- Environment details (Next.js version, Node version)
- Relevant error logs (with `AUTH_DEBUG="true"`)
- Steps to reproduce
- Expected vs actual behavior

[Report Issues](https://github.com/skavl-media/utils/issues)

### Development

```bash
# Clone and setup the monorepo
git clone <repository>
cd utils
pnpm install

# Work with the subrite-auth package
cd packages/subrite-auth

# Run tests
pnpm test

# Build package
pnpm build

# Run tests from monorepo root
pnpm --filter @skavl-media/subrite-auth test
```

---

---

## 📚 Additional Documentation

### For Contributors & Maintainers

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** - Deep technical architecture, design patterns, and system internals
- **[Flow Diagrams](./src/lib/auth-flow.mmd)** - Mermaid source for system architecture diagrams

### For Advanced Usage

Looking for architectural insights, contribution guidelines, or need to extend the system? The Architecture Guide covers:

- 🏗️ **System design philosophy** and layer responsibilities  
- 🔄 **Authentication flow internals** with detailed decision points
- 🧠 **Session transformation engine** patterns and extension points
- 🔍 **Permission system implementation** and adding new content types
- 🔧 **Token management internals** and error recovery mechanisms  
- 🛡️ **Performance & security patterns** for production systems

---

**Built with ❤️ by the Skavl Media team for the subscription content ecosystem.**
