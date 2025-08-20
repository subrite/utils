/**
 * Represents address information for a Subrite user
 */
export interface SubriteUserAddress {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  postCode?: string | null;
  country?: string | null;
  name?: string | null;
  email?: string;
  companyName?: string | null;
  organizationNo?: string | null;
}

/**
 * Represents a subscription product
 */
export interface SubscriptionProduct {
  id?: number;
  name?: string;
}

/**
 * Represents a user subscription
 */
export interface UserSubscription {
  subscriptionId?: number;
  packageId?: number;
  status?: string;
  packageName?: string;
  createdAt?: string;
  activatedAt?: string;
  expiresAt?: string;
  subscriptionProducts?: SubscriptionProduct[];
}

/**
 * Main user interface for Subrite authentication
 */
export interface SubriteUser {
  id?: string;
  tokenVersion?: number;
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
  nickName?: string | null;
  fullName?: string | null;
  avatar?: string | null;
  email?: string | null;
  phone?: string | null;
  userType?: string;
  memberNumber?: string | null;
  address?: SubriteUserAddress;
  subscriptions?: UserSubscription[];
  customPropertyValues?: Record<string, unknown>;
  contentChannels?: ContentChannel[];
  podcasts?: Podcast[];
  consents?: UserConsent[];
  profileLastUpdated?: number;
}

/**
 * Represents a content channel
 */
export interface ContentChannel {
  id: number;
  name: string;
  description: string | null;
  tenantId: number;
  createdAt: string;
}

/**
 * Represents a podcast
 */
export interface Podcast {
  id: number;
  podcastUrlSignature: string;
  imageUrl: string;
  name: string;
}

/**
 * Represents user consent information
 */
export interface UserConsent {
  consentStatus: string;
  id: number;
  title: string;
  description: string;
  image: string;
  showOnCheckoutPage: boolean;
  showOnMyPage: boolean;
  status: boolean;
  frequency: string;
  purpose: string;
}

/**
 * Authentication error codes
 */
export type AuthErrorCode =
  | 'INVALID_TOKEN'
  | 'EXPIRED_TOKEN'
  | 'REFRESH_FAILED'
  | 'NETWORK_ERROR'
  | 'CONFIG_ERROR'
  | 'UNKNOWN_ERROR';

/**
 * Custom error class for authentication errors
 */
export class AuthError extends Error {
  public readonly code: AuthErrorCode;
  public readonly statusCode?: number;
  
  constructor(
    code: AuthErrorCode,
    message: string,
    statusCode?: number,
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.name = 'AuthError';
    Object.setPrototypeOf(this, AuthError.prototype);
  }
}

/**
 * Basic JWT structure for Subrite authentication
 */
export interface SubriteJWT {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
}

/**
 * Enhanced JWT token with additional metadata for better type safety
 */
export interface EnhancedJWT {
  /** Token expiration timestamp (Unix epoch) */
  exp?: number;
  /** User data associated with the token */
  user?: SubriteUser;
  /** Number of consecutive refresh failures */
  refreshFailCount?: number;
  /** Timestamp of first refresh failure (ms epoch) */
  refreshFailFirstAt?: number;
  /** Timestamp until which refresh attempts should be throttled (ms epoch) */
  refreshCooldownUntil?: number;
  /** Legacy token data for backward compatibility */
  data?: LegacyTokenData;
}

/**
 * Legacy token data structure for backward compatibility
 */
export interface LegacyTokenData {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
}

/**
 * Token type that guarantees user data is present
 */
export type TokenWithUser = EnhancedJWT & Required<Pick<EnhancedJWT, 'user'>>;

/**
 * Token type that guarantees legacy data is present
 */
export type TokenWithLegacyData = EnhancedJWT & Required<Pick<EnhancedJWT, 'data'>>;

/**
 * Union type for all possible token formats
 */
export type AnySubriteToken = EnhancedJWT | TokenWithUser | TokenWithLegacyData;

/**
 * Type-safe utility functions for token property access
 */
export namespace TokenUtils {
  export function getUserId(token: AnySubriteToken, user?: SubriteUser): string | undefined {
    return token.user?.id || user?.id;
  }

  export function getUserEmail(
    token: AnySubriteToken,
    user?: SubriteUser,
  ): string | null | undefined {
    return token.user?.email || user?.email;
  }

  export function getTokenExpiration(
    token: AnySubriteToken,
    user?: SubriteUser,
  ): number | undefined {
    return (
      token.exp ||
      token.user?.accessTokenExpires ||
      token.data?.accessTokenExpires ||
      user?.accessTokenExpires
    );
  }

  export function hasUser(token: AnySubriteToken): token is TokenWithUser {
    return !!(token as TokenWithUser).user;
  }

  export function hasLegacyData(token: AnySubriteToken): token is TokenWithLegacyData {
    return !!(token as TokenWithLegacyData).data;
  }
}

declare module 'next-auth' {
  interface Session {
    user: SubriteUser;
    expires: string;
    googlebot?: boolean;
    draftMode?: boolean;
    sessionVersion?: number;
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface User extends SubriteUser {}
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface AdapterUser extends SubriteUser {}
}

declare module 'next-auth/jwt' {
  interface JWT extends EnhancedJWT {
    user?: SubriteUser;
    /**
     * @internal internal state for refresh control
     * These should be treated as immutable - create new token objects instead of mutating
     */
    refreshFailCount?: number;
    /**
     * @internal internal state for refresh control
     * These should be treated as immutable - create new token objects instead of mutating
     */
    refreshFailFirstAt?: number; // ms epoch
    /**
     * @internal internal state for refresh control
     * These should be treated as immutable - create new token objects instead of mutating
     */
    refreshCooldownUntil?: number; // ms epoch
    /**
     * @deprecated Use user instead
     */
    data?: LegacyTokenData;
  }
}
