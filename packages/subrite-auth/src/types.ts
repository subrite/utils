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
  address?: {
    line1?: string | null;
    line2?: string | null;
    city?: string | null;
    postCode?: string | null;
    country?: string | null;
    name?: string | null;
    email?: string;
    companyName?: string | null;
    organizationNo?: string | null;
  };
  subscriptions?: Array<{
    subscriptionId?: number;
    packageId?: number;
    status?: string;
    packageName?: string;
    createdAt?: string;
    activatedAt?: string;
    expiresAt?: string;
    subscriptionProducts?: Array<{
      id?: number;
      name?: string;
    }>;
  }>;
  customPropertyValues?: any;
  contentChannels?: Array<{
    id: number;
    name: string;
    description: string | null;
    tenantId: number;
    createdAt: string;
  }>;
  podcasts?: Array<{
    id: number;
    podcastUrlSignature: string;
    imageUrl: string;
    name: string;
  }>;
  consents?: Array<{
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
  }>;
  profileLastUpdated?: number;
}

export type AuthErrorCode =
  | 'INVALID_TOKEN'
  | 'EXPIRED_TOKEN'
  | 'REFRESH_FAILED'
  | 'NETWORK_ERROR'
  | 'CONFIG_ERROR'
  | 'UNKNOWN_ERROR';

export class AuthError extends Error {
  constructor(
    public code: AuthErrorCode,
    message: string,
    public statusCode?: number,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

export interface SubriteJWT {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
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
  interface JWT {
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
    data?: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpires: number;
    };
  }
}
