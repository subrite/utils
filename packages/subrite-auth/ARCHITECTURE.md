# Subrite Auth System Architecture Guide

**Deep technical architecture for contributors and maintainers**

This document provides in-depth architectural insights, design patterns, and engineering guidance for the `@skavl-media/subrite-auth` package.

> **📋 Document Scope**: This is a technical deep-dive for system understanding, contribution, and extension. For basic setup, API usage, and integration examples, see [README.md](./README.md).

---

## 📖 Table of Contents

- [System Design Philosophy](#system-design-philosophy)
- [Architecture Layers](#architecture-layers)
- [Authentication Flow Deep Dive](#authentication-flow-deep-dive)
- [Session Transformation Engine](#session-transformation-engine)
- [Permission System Implementation](#permission-system-implementation)
- [Token Management Internals](#token-management-internals)
- [Performance & Security Patterns](#performance--security-patterns)
- [Extension & Contribution Guidelines](#extension--contribution-guidelines)

---

## 🎯 System Design Philosophy

### Core Design Principles

The Subrite Auth package implements a **business-logic-first architecture** where authentication serves content access control, not the other way around. This fundamental design decision shapes every architectural choice.

```mermaid
graph TD
    subgraph "🎯 Business Context"
        BUSINESS["<b>Subrite Auth Package</b><br/><br/>🏢 <b>Purpose:</b> Subscription-based content platform auth<br/>📋 <b>Domain:</b> Multi-tenant media/content management<br/>🔑 <b>Core Value:</b> Fine-grained access control for digital content<br/><br/>📦 <b>What users get:</b><br/>• Seamless login to content platforms<br/>• Automatic subscription-based access<br/>• Cross-tenant content permissions<br/>• Admin overrides for management"]
    end

    subgraph "🔄 High-Level Data Flow"
        USER["👤 User"] --> AUTH["🔐 Authentication"]
        AUTH --> SUBRITE["🏢 Subrite Platform"]
        SUBRITE --> TOKENS["🎫 Tokens & Profile"]
        TOKENS --> TRANSFORM["🔄 Session Transform"]
        TRANSFORM --> PERMISSIONS["🛡️ Access Control"]
        PERMISSIONS --> CONTENT["🎬 Content Access"]
    end
```

### Key Architectural Principles

**🏗️ Layered Architecture**: Clean separation between presentation, business logic, authentication, and external services

**🔄 Session-Centric Design**: All business logic flows through session transformation—this is the heart of the system

**🛡️ Permission-Based Access**: Content access is determined by subscription data, not just authentication status

**⚡ Performance-First**: Request coalescing, caching, and efficient token management prevent performance bottlenecks

---

## 🏗️ Architecture Layers

The system is built on four distinct layers, each with specific responsibilities. Understanding these layers helps you know where to make changes and how data flows through the system.

```mermaid
graph TD
    subgraph "🏗️ System Architecture Layers"
        direction TB

        UI_LAYER["🖼️ <b>Presentation Layer</b><br/>React Hooks & Components<br/>• useAuth() - main auth state<br/>• useAuthCheck() - route protection<br/>• URL generators for login/logout<br/>• SessionProvider wrapper"]

        BUSINESS_LAYER["🧠 <b>Business Logic Layer</b><br/>Session Transformation & Access Control<br/>• transformSession() - core business logic<br/>• Permission checkers (packages, products, etc.)<br/>• Special access modes (admin, bot, draft)<br/>• Subscription validation"]

        AUTH_LAYER["🔐 <b>Authentication Layer</b><br/>NextAuth + Subrite Integration<br/>• OAuth 2.0 flow management<br/>• JWT token lifecycle<br/>• Refresh token handling<br/>• Error recovery & cooldowns"]

        SUBRITE_LAYER["🏢 <b>Subrite Platform Layer</b><br/>External Subscription Service<br/>• User authentication<br/>• Subscription management<br/>• Profile data & permissions<br/>• Content access definitions"]

        UI_LAYER --> BUSINESS_LAYER
        BUSINESS_LAYER --> AUTH_LAYER
        AUTH_LAYER --> SUBRITE_LAYER
    end
```

### Layer Responsibilities

#### 🖼️ Presentation Layer (`/hooks`, `/components`)

- **What it does**: Provides React hooks and components for client-side integration
- **When to modify**: Adding new client-side features, changing hook APIs
- **Key files**: `useAuth.ts`, `useAuthCheck.ts`, `SessionProvider.tsx`
- **Developer tip**: This layer should be thin—complex logic belongs in the business layer

#### 🧠 Business Logic Layer (`/util`)

- **What it does**: Contains the core business rules for access control and session management
- **When to modify**: Changing permission logic, adding new content types, modifying access rules
- **Key files**: `transformSession.ts` (this is the most important file in the system)
- **Developer tip**: This is where most business requirements get implemented

#### 🔐 Authentication Layer (`/lib`)

- **What it does**: Handles OAuth flows, token management, and integration with NextAuth.js
- **When to modify**: Changing auth flows, token refresh logic, error handling
- **Key files**: `getAuthConfig.ts`, `handleRefreshFlow.ts`, `getRefreshToken.ts`
- **Developer tip**: Be very careful with changes here—authentication bugs are hard to debug

#### 🏢 Subrite Platform Layer (External)

- **What it does**: External service that provides user data and subscription information
- **When to modify**: Never—this is an external dependency
- **Integration points**: API calls in `getProfile.ts`, `getRefreshToken.ts`
- **Developer tip**: Always handle external service failures gracefully

---

## 🔄 Authentication Flow Deep Dive

Understanding the complete authentication lifecycle helps you debug issues and understand where to add new features.

```mermaid
graph TD
    subgraph "🔄 Authentication Lifecycle"
        direction TB

        USER_INTENT["👤 User Intent<br/>Access protected content"]

        AUTH_DECISION{"🔍 Auth Status Check"}
        USER_INTENT --> AUTH_DECISION

        AUTH_DECISION -->|"Not Authenticated"| LOGIN_FLOW["🚀 Login Flow"]
        AUTH_DECISION -->|"Authenticated"| TOKEN_CHECK["🎫 Token Validation"]
        AUTH_DECISION -->|"Special Mode"| SPECIAL_ACCESS["🎭 Special Access Bypass"]

        LOGIN_FLOW --> OAUTH_REDIRECT["↗️ Redirect to Subrite OAuth"]
        OAUTH_REDIRECT --> SUBRITE_AUTH["🏢 Subrite handles authentication"]
        SUBRITE_AUTH --> OAUTH_CALLBACK["↩️ OAuth callback with tokens"]
        OAUTH_CALLBACK --> INITIAL_SIGNIN["🆕 Initial Sign-in Processing"]

        TOKEN_CHECK --> TOKEN_EXPIRED{"⏰ Token Expired?"}
        TOKEN_EXPIRED -->|"Valid"| SESSION_READY["✅ Session Ready"]
        TOKEN_EXPIRED -->|"Expired"| REFRESH_FLOW["🔄 Token Refresh Flow"]
        TOKEN_EXPIRED -->|"Invalid"| FORCED_LOGOUT["❌ Force Logout"]

        REFRESH_FLOW --> REFRESH_SUCCESS{"🔄 Refresh Success?"}
        REFRESH_SUCCESS -->|"Success"| SESSION_READY
        REFRESH_SUCCESS -->|"Failure"| FAILURE_HANDLING["🚨 Failure State Management"]

        FAILURE_HANDLING --> RETRY_THRESHOLD{"🔢 Retry Threshold?"}
        RETRY_THRESHOLD -->|"Below Threshold"| COOLDOWN["⏳ Apply Cooldown"]
        RETRY_THRESHOLD -->|"Exceeded"| FORCED_LOGOUT
        COOLDOWN --> TOKEN_CHECK

        SPECIAL_ACCESS --> SESSION_READY
        INITIAL_SIGNIN --> SESSION_READY
        SESSION_READY --> CONTENT_ACCESS["🎯 Content Access Granted"]
    end
```

### Understanding Each Phase

#### 🚀 Login Flow (New Users)

- **Trigger**: User clicks login button or accesses protected content
- **Process**: NextAuth redirects to Subrite OAuth → User authenticates → OAuth callback
- **Result**: Fresh tokens and user profile data
- **Developer notes**: Initial sign-in always fetches fresh profile data for accuracy

#### 🎫 Token Validation (Returning Users)

- **Trigger**: Any request with existing session
- **Process**: Check token expiration, validate structure
- **Result**: Either proceed with valid session or trigger refresh
- **Developer notes**: This happens on every request—keep it fast

#### 🔄 Token Refresh Flow (Expired Tokens)

- **Trigger**: Access token expired but refresh token still valid
- **Process**: Background refresh, profile update, error handling
- **Result**: Updated tokens or failure state
- **Developer notes**: Complex flow with retry logic and cooldowns

#### 🎭 Special Access Modes

- **Googlebot**: Full access for SEO crawling
- **Draft Mode**: Preview access for content editors
- **Admin Override**: Bypass all restrictions
- **Developer notes**: These bypass normal business logic—handle carefully

---

## 🧠 Session Transformation Engine

The `transformSession()` function is the **heart of the business logic**. Every authentication decision flows through this function.

```mermaid
graph TD
    subgraph "🧠 Core Business Logic: Session Transformation"
        direction TB

        RAW_SESSION["📋 Raw NextAuth Session<br/>Basic user + token data"]

        TRANSFORM_START["🔄 transformSession()"]
        RAW_SESSION --> TRANSFORM_START

        SESSION_TYPE{"🎭 Session Type?"}
        TRANSFORM_START --> SESSION_TYPE

        SESSION_TYPE -->|"No Session"| NULL_STATE["❌ Null State<br/>All access = false"]
        SESSION_TYPE -->|"Googlebot"| BOT_STATE["🤖 Bot Mode<br/>All access = true<br/>(SEO optimization)"]
        SESSION_TYPE -->|"Draft Mode"| DRAFT_STATE["📝 Preview Mode<br/>All access = true<br/>(Content preview)"]
        SESSION_TYPE -->|"Regular User"| USER_ANALYSIS["👤 User Analysis"]

        USER_ANALYSIS --> ADMIN_CHECK{"👑 Admin User?"}
        ADMIN_CHECK -->|"Yes"| ADMIN_STATE["👑 Admin Permissions<br/>All access = true<br/>Override all restrictions"]
        ADMIN_CHECK -->|"No"| SUBSCRIPTION_ANALYSIS["📊 Subscription Analysis"]

        SUBSCRIPTION_ANALYSIS --> ACTIVE_SUBS["🔍 Active Subscriptions<br/>• Status = 'active'<br/>• Extract packages & products<br/>• Map content channels<br/>• Validate consent settings"]

        ACTIVE_SUBS --> ACCESS_FLAGS["🚩 Generate Access Flags<br/>• isLoggedIn<br/>• hasAccess (admin OR active subscriber)<br/>• hasLimitedAccess (logged in)<br/>• isActiveSubscriber"]

        ACCESS_FLAGS --> PERMISSION_BUILDERS["🔧 Build Permission Checkers"]

        PERMISSION_BUILDERS --> ENRICHED_SESSION["✨ Enriched Session Object<br/>• All user data & profile<br/>• Access control flags<br/>• Permission checking functions<br/>• Business rule enforcement"]

        NULL_STATE --> ENRICHED_SESSION
        BOT_STATE --> ENRICHED_SESSION
        DRAFT_STATE --> ENRICHED_SESSION
        ADMIN_STATE --> ENRICHED_SESSION
    end
```

### Key Decision Points

#### 🎭 Session Type Detection

```typescript
// Code location: src/util/transformSession.ts:19-68
if (!session)
  return {
    /* null state */
  };
if (session?.googlebot)
  return {
    /* bot state */
  };
if (session?.draftMode)
  return {
    /* draft state */
  };
// Otherwise: regular user flow
```

**Developer guidance**: This is where special access modes are handled. When adding new special modes, follow this pattern.

#### 👑 Admin Detection

```typescript
// Code location: src/util/transformSession.ts:75
const isAdmin = adminDisabled ? false : (user?.userType?.includes('admin') ?? false);
```

**Developer guidance**: Admin override can be disabled via environment variable. This is useful for testing subscription logic without admin interference.

#### 📊 Subscription Analysis

```typescript
// Code location: src/util/transformSession.ts:76
const isActiveSubscriber = user?.subscriptions?.some((sub) => sub.status === 'active') || false;
```

**Developer guidance**: Only subscriptions with `status === 'active'` grant access. This is a critical business rule.

### Permission Checker Functions

Each content type has its own permission checker. Understanding these patterns helps you add new content types:

```typescript
// Package access: requires active subscription with matching packageId
const checkPackage = (packageId: number) => {
  const access = user?.subscriptions?.find((subscription) => {
    return subscription.status === 'active' && subscription.packageId === packageId;
  });
  return Boolean(isAdmin || access);
};

// Product access: any active subscription containing the product
const checkProduct = (productId: number) => {
  const productIds = user?.subscriptions
    ?.map((subscription) => subscription?.subscriptionProducts?.map((product) => product.id))
    .flat();
  const access = productIds?.includes(productId);
  return Boolean(isAdmin || access);
};

// NEW: Multiple product access (OR logic)
const checkProducts = (productIds: number[]) => {
  const userProductIds = user?.subscriptions
    ?.map((subscription) => subscription?.subscriptionProducts?.map((product) => product.id))
    .flat();
  const access = productIds.some((productId) => userProductIds?.includes(productId));
  return Boolean(isAdmin || access);
};
```

**Developer patterns**:

- Always check `isAdmin` first—admins bypass all restrictions
- Use `Boolean()` to ensure return type consistency
- Handle missing data gracefully with optional chaining
- Follow the OR logic pattern for multiple items

---

## 🔍 Permission System Implementation

The permission system is where business rules are enforced. Understanding this system is crucial for implementing content access features.

```mermaid
graph TD
    subgraph "🔍 Permission System: Content Access Control"
        direction TB

        PERMISSION_REQUEST["🎯 Permission Check Request<br/>checkPackage(123)<br/>checkProducts([45,67,89])"]

        USER_CONTEXT["👤 User Context Analysis"]
        PERMISSION_REQUEST --> USER_CONTEXT

        ADMIN_OVERRIDE{"👑 Admin Override?"}
        USER_CONTEXT --> ADMIN_OVERRIDE
        ADMIN_OVERRIDE -->|"Yes"| GRANT_ACCESS["✅ Access Granted<br/>Admin bypasses all restrictions"]

        ADMIN_OVERRIDE -->|"No"| SUBSCRIPTION_LOOKUP["📊 Subscription Data Lookup"]

        SUBSCRIPTION_LOOKUP --> CONTENT_MAPPING["🗺️ Content Permission Mapping<br/><br/>📦 <b>Packages:</b> subscription.packageId<br/>🛍️ <b>Products:</b> subscription.subscriptionProducts[]<br/>📺 <b>Channels:</b> user.contentChannels[]<br/>🎙️ <b>Podcasts:</b> user.podcasts[]<br/>✅ <b>Consents:</b> user.consents[] (status='accepted')"]

        CONTENT_MAPPING --> ACCESS_CALCULATION["🧮 Access Calculation<br/><br/>• Single ID: Direct lookup<br/>• Multiple IDs: ANY match (OR logic)<br/>• Active subscription required<br/>• Content-specific rules"]

        ACCESS_CALCULATION --> PERMISSION_RESULT["🎯 Permission Result"]
        PERMISSION_RESULT --> GRANT_ACCESS
        PERMISSION_RESULT --> DENY_ACCESS["❌ Access Denied<br/>No matching permissions"]

        GRANT_ACCESS --> CONTENT_DELIVERY["🎬 Content Delivered"]
        DENY_ACCESS --> ACCESS_RESTRICTION["🚫 Access Restricted<br/>Show upgrade prompts"]
    end
```

### Content Type Matrix

| Content Type | Data Source                                | Business Rule                                     | Use Case                                             |
| ------------ | ------------------------------------------ | ------------------------------------------------- | ---------------------------------------------------- |
| **Packages** | `subscription.packageId`                   | Must have active subscription to specific package | Subscription tiers (Basic, Premium, Enterprise)      |
| **Products** | `subscription.subscriptionProducts[]`      | Any active subscription containing the product    | Individual content items (articles, videos, courses) |
| **Channels** | `user.contentChannels[]`                   | Direct permission assignment                      | Content categories (News, Sports, Entertainment)     |
| **Podcasts** | `user.podcasts[]`                          | Direct permission assignment                      | Audio content access                                 |
| **Consents** | `user.consents[]` with `status='accepted'` | User must have explicitly consented               | GDPR compliance, marketing permissions               |

### Implementation Patterns

#### Adding New Content Types

When adding a new content type, follow this pattern:

1. **Add to TypeScript interface** (`src/util/transformSession.ts:4-17`)

```typescript
export interface AuthData {
  // ... existing fields
  checkNewContentType: (id: number) => boolean; // Add your checker
}
```

2. **Implement the checker function** (`src/util/transformSession.ts:100+`)

```typescript
const checkNewContentType = (contentId: number) => {
  const access = user?.newContentType?.find((item) => {
    return item.id === contentId; // Your business logic here
  });
  return Boolean(isAdmin || access);
};
```

3. **Add to return object** (`src/util/transformSession.ts:130+`)

```typescript
return {
  // ... existing fields
  checkNewContentType,
};
```

4. **Handle special states** (null, googlebot, draftMode)

```typescript
// In null state (line ~30)
checkNewContentType: (_) => false,

// In googlebot/draft state (line ~46, ~63)
checkNewContentType: (_) => true,
```

#### Batch vs Single Checks

- **Single checks** (`checkProduct(id)`): Use for individual content access
- **Batch checks** (`checkProducts([ids])`): Use when user needs access to ANY of multiple items
- **Implementation**: Batch checks use `Array.some()` for OR logic

```typescript
// Single: exact match required
const hasAccess = checkProduct(123);

// Batch: ANY match grants access
const hasAnyAccess = checkProducts([123, 456, 789]);
```

---

## 🔧 Token Management Internals

Token management is one of the most complex parts of the system. Understanding this helps you debug authentication issues and implement new auth features.

```mermaid
graph TD
    subgraph "🔧 Technical Implementation: Token Management"
        direction TB

        TOKEN_LIFECYCLE["🎫 Token Lifecycle Management"]

        INITIAL_TOKENS["🆕 Initial Tokens<br/>From OAuth callback"]
        LEGACY_MIGRATION["🔄 Legacy Token Migration<br/>Upgrade old token format"]
        ACTIVE_REFRESH["♻️ Active Token Refresh<br/>Before expiration"]
        FAILURE_RECOVERY["🚨 Failure Recovery<br/>Handle refresh errors"]

        TOKEN_LIFECYCLE --> INITIAL_TOKENS
        TOKEN_LIFECYCLE --> LEGACY_MIGRATION
        TOKEN_LIFECYCLE --> ACTIVE_REFRESH
        TOKEN_LIFECYCLE --> FAILURE_RECOVERY

        INITIAL_TOKENS --> PROFILE_ENRICHMENT["👤 Profile Data Enrichment"]
        LEGACY_MIGRATION --> PROFILE_ENRICHMENT
        ACTIVE_REFRESH --> PROFILE_ENRICHMENT

        PROFILE_ENRICHMENT --> TOKEN_VALIDATION["✅ Token Structure Validation<br/>• Required fields present<br/>• Expiration times valid<br/>• Format compliance"]

        TOKEN_VALIDATION --> COALESCING["🔄 Request Coalescing<br/>Prevent duplicate refresh calls<br/>for same user/token"]

        COALESCING --> ERROR_HANDLING["🛡️ Error Handling<br/>• Retry mechanisms<br/>• Exponential backoff<br/>• Cooldown periods<br/>• Failure thresholds"]

        ERROR_HANDLING --> TOKEN_READY["✅ Token Ready for Use"]
        FAILURE_RECOVERY --> ERROR_HANDLING
    end
```

### Token Lifecycle Phases

#### 🆕 Initial Token Processing (`handleInitialSignIn.ts`)

**Trigger**: User completes OAuth flow
**Process**:

1. Validate token structure
2. Fetch user profile data
3. Merge tokens with profile
4. Set token version to 1

**Developer notes**: This is the "happy path" for new authentications. Profile fetch failures are handled gracefully.

#### 🔄 Legacy Migration (`handleLegacyMigration.ts`)

**Trigger**: Old token format detected
**Process**:

1. Convert legacy format to current structure
2. Attempt token refresh
3. Fetch fresh profile data
4. Update to current version

**Developer notes**: Provides backward compatibility. Remove this code carefully after migration period.

#### ♻️ Active Refresh (`handleRefreshFlow.ts`)

**Trigger**: Token expiring soon or already expired
**Process**:

1. Check if refresh is needed
2. Coalesce concurrent requests
3. Refresh access token
4. Update profile data
5. Handle failures with backoff

**Developer notes**: Most complex flow. Contains retry logic, cooldowns, and failure state management.

### Request Coalescing Pattern

One of the most important performance optimizations:

```typescript
// Code location: src/lib/getRefreshToken.ts:34-54
const inFlightRefreshes = new Map<string, Promise<RefreshTokenResult>>();

function getRefreshKey(user: SubriteJWTUser): string {
  const userIdentifier = (user as any).id || 'anonymous';
  const tokenIdentifier = user.refreshToken || user.accessToken;
  return `${userIdentifier}:${tokenIdentifier}`;
}
```

**Why this matters**: Without coalescing, multiple simultaneous requests could trigger multiple token refreshes, leading to rate limiting or token invalidation.

**Developer guidance**: Always use this pattern for expensive operations that might be called concurrently.

### Failure State Management

The system includes sophisticated failure handling:

```typescript
interface JWT {
  refreshFailCount?: number; // How many failures so far
  refreshFailFirstAt?: number; // When failures started
  refreshCooldownUntil?: number; // When to allow next attempt
}
```

**Failure thresholds**: Configurable via `AUTH_REFRESH_FAIL_THRESHOLD` (default: 2)
**Cooldown periods**: Configurable via `SUBRITE_REFRESH_FAILURE_COOLDOWN_MS` (default: 15 seconds)
**Failure windows**: Configurable via `AUTH_REFRESH_FAIL_WINDOW_MS` (default: 5 minutes)

**Developer guidance**: These settings balance user experience with API protection. Adjust based on your error rates and user feedback.

---

## 📊 Data Flow Architecture

Understanding how this package integrates with different parts of a Next.js application helps you implement new features correctly.

```mermaid
graph LR
    subgraph "📊 Data Flows & Integration Points"
        direction LR

        FRONTEND["🖥️ Frontend App<br/>React components<br/>& hooks"]

        NEXTAUTH["🔗 NextAuth.js<br/>Session management<br/>& OAuth flow"]

        SUBRITE_API["🌐 Subrite API<br/>User profile<br/>& subscriptions"]

        CONTENT_CMS["📚 Content System<br/>Protected content<br/>& media"]

        FRONTEND <==> NEXTAUTH
        NEXTAUTH <==> SUBRITE_API
        FRONTEND <==> CONTENT_CMS

        NEXTAUTH -.->|"Profile enrichment"| SUBRITE_API
        CONTENT_CMS -.->|"Access validation"| NEXTAUTH
    end
```

### Integration Architecture Patterns

The system provides clean abstractions at each layer:

- **Presentation**: Hooks abstract session complexity from components
- **Business Logic**: `transformSession()` centralizes all business rules
- **Authentication**: NextAuth integration handles OAuth complexity
- **External API**: Graceful handling of Subrite platform dependencies

**Key insight**: Each layer has a single responsibility and clear interfaces, making the system testable and maintainable.

---

## 🛡️ Performance & Security Patterns

Security considerations and error handling patterns that every developer should understand.

```mermaid
graph TD
    subgraph "🛡️ Security & Error Boundaries"
        direction TB

        SECURITY_FEATURES["🔒 Security Features<br/><br/>🛡️ <b>Authentication Security:</b><br/>• JWT token validation<br/>• Secure cookie handling<br/>• CSRF protection via NextAuth<br/>• Origin validation for redirects<br/><br/>⚡ <b>Performance Security:</b><br/>• Request coalescing<br/>• Rate limiting on refresh<br/>• Exponential backoff<br/>• Memory leak prevention<br/><br/>🚨 <b>Error Security:</b><br/>• Graceful degradation<br/>• Fail-safe access denial<br/>• Audit trail logging<br/>• User session protection"]
    end
```

### Security Principles

#### 🔒 Fail-Safe Defaults

```typescript
// Always default to no access
const checkProduct = (productId: number) => {
  try {
    // Business logic here
    return Boolean(isAdmin || access);
  } catch (error) {
    logger.error('Permission check failed', error);
    return false; // Fail-safe: deny access on errors
  }
};
```

#### 🛡️ Input Validation

```typescript
// Validate token structure before use
const validation = validateTokenStructure(user);
if (!validation.valid) {
  logger.error('Invalid token structure:', validation.error);
  return {}; // Empty token prevents sign-in
}
```

#### 🚨 Error Boundaries

```typescript
// Graceful error handling with fallbacks
try {
  const member = await getProfileDataWithRetry({
    accessToken: user.accessToken,
    accessTokenExpires: user.accessTokenExpires,
  });
  return { ...user, ...member }; // Success path
} catch (err) {
  logger.error('Profile fetch failed:', err);
  return user; // Fallback: use cached data
}
```

### Error Handling Patterns

#### Network Errors

- **Retry with exponential backoff**
- **Fallback to cached data**
- **User-friendly error messages**

#### Token Errors

- **Graceful degradation to limited access**
- **Automatic refresh attempts**
- **Forced logout only as last resort**

#### API Errors

- **Distinguish between temporary and permanent failures**
- **Log sufficient detail for debugging**
- **Maintain user session when possible**

---

## 🛠️ Extension & Contribution Guidelines

Practical guidelines for working with this codebase effectively.

### Code Organization Principles

#### File Structure

```
src/
├── lib/           # Authentication layer (NextAuth integration)
├── hooks/         # Presentation layer (React hooks)
├── components/    # Presentation layer (React components)
├── util/          # Business logic layer (session transformation)
└── types.ts       # TypeScript definitions
```

#### Import Patterns

```typescript
// Good: Import from specific modules
import { useAuth } from '@skavl-media/subrite-auth/hooks';
import { getServerAuth } from '@skavl-media/subrite-auth';

// Avoid: Barrel imports in performance-critical code
import { useAuth, getServerAuth } from '@skavl-media/subrite-auth';
```

### Testing Strategies

#### Unit Testing

- **Focus on business logic** (`transformSession.ts`)
- **Mock external dependencies** (Subrite API calls)
- **Test edge cases** (null sessions, expired tokens, API failures)

#### Integration Testing

- **Test complete auth flows** (login → access check → content delivery)
- **Verify token refresh behavior**
- **Test special access modes** (admin, googlebot, draft)

#### Example Test Structure

```typescript
describe('transformSession', () => {
  it('grants admin access for admin users', () => {
    const session = createMockSession({ userType: 'admin' });
    const result = transformSession(session);
    expect(result.isAdmin).toBe(true);
    expect(result.checkProduct(999)).toBe(true); // Admin bypasses all checks
  });

  it('respects subscription-based access for regular users', () => {
    const session = createMockSession({
      userType: 'member',
      subscriptions: [{ status: 'active', subscriptionProducts: [{ id: 123 }] }],
    });
    const result = transformSession(session);
    expect(result.checkProduct(123)).toBe(true); // Has access
    expect(result.checkProduct(456)).toBe(false); // No access
  });
});
```

### Debugging Tips

#### Common Issues and Solutions

**🐛 "Permission denied" but user has subscription**

- Check subscription `status === 'active'`
- Verify product IDs match exactly
- Check if admin override is disabled

**🐛 "Token refresh loops"**

- Check environment variables (especially `NEXT_PUBLIC_NEXTAUTH_URL`)
- Verify Subrite API connectivity
- Look for request coalescing issues

**🐛 "Session not found"**

- Ensure `SessionContextProviders` wraps your app
- Check server-side session hydration
- Verify NextAuth configuration

#### Debug Mode

```env
AUTH_DEBUG="true"
AUTH_LOG_LEVEL="debug"
```

Enable detailed logging to understand auth flow execution.

#### Useful Debug Commands

```typescript
// Check current session state
console.log('Auth state:', useAuth());

// Verify server auth
const serverAuth = await getServerAuth();
console.log('Server auth:', serverAuth);

// Check token expiration
import { isTokenExpired } from '@skavl-media/subrite-auth';
console.log('Token expired:', isTokenExpired(user.accessToken, user.accessTokenExpires));
```

### Performance Considerations

#### Request Optimization

- **Use request coalescing** for concurrent refresh requests
- **Cache profile data** with appropriate TTL
- **Minimize token validation overhead**

#### Bundle Size

- **Use selective imports** to avoid pulling in unused code
- **Server-side code** should not be bundled with client code
- **Tree-shaking friendly** exports

#### Memory Management

- **Clean up failed request states**
- **Avoid memory leaks** in long-running processes
- **Monitor token refresh frequency**

---

## 🎓 Conclusion

This architecture guide provides the foundation for understanding and working with the Subrite Auth system. Key takeaways for mid-level engineers:

1. **Understand the business context**: This is a subscription-based content access control system, not just authentication
2. **Master session transformation**: The `transformSession()` function is the heart of the system
3. **Follow the permission patterns**: Use the established patterns when adding new content types
4. **Respect the security model**: Always fail-safe, validate inputs, handle errors gracefully
5. **Use the debugging tools**: Enable debug mode and understand the logging to troubleshoot issues

The system is designed to be extensible and maintainable. When adding new features, follow the established patterns and maintain the separation of concerns between the different architectural layers.

For additional resources, refer to:

- [README.md](./README.md) - Setup and basic usage
- [Architecture Flow Diagram](./src/lib/auth-flow.mmd) - Detailed mermaid diagrams
- [Source Code](./src/) - Implementation details
- [Test Files](./src/__tests__/) - Usage examples and edge cases
