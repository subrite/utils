import { SubriteConfig } from '@subrite/next-auth-provider';
import { AuthErrorHandler } from './errorHandler';

/**
 * Centralized configuration utility for the Subrite Auth package
 * Loads and validates all environment variables in one place
 *
 * SECURITY CONFIGURATION:
 * - JWT wrapper tokens have 24-hour lifetime (allows 6x Subrite token refreshes)
 * - Sessions last 7 days (leveraging 1-year Subrite refresh token validity)
 * - Session updates every 2 hours to trigger refresh checks and keep sessions active
 * - Subrite access tokens refresh every 4 hours automatically using long-lived refresh tokens
 * - Weekly re-authentication balances security with productivity
 * - Immediate session revocation possible despite longer session windows
 */

export interface AuthConfig {
  // Subrite OAuth Configuration
  subriteClientId: string;
  subriteClientSecret: string;
  subriteUrl: string;
  subriteApiUrl: string;

  // NextAuth Configuration
  sessionUpdateAge: number; // seconds
  sessionMaxAge: number; // seconds
  jwtMaxAge: number; // seconds
  refreshFailThreshold: number;
  refreshFailWindowMs: number; // milliseconds

  // Subrite Specific Settings
  refreshFailureCooldownMs: number; // milliseconds
  refreshAheadMinutes: number; // minutes
  profileInfoRevalidate: number; // seconds

  // Debug and Logging
  authDebug: boolean;
  authLogErrors: boolean;
  authLogLevel: 'error' | 'warn' | 'info' | 'debug';

  // Environment
  nodeEnv: string;
  useSecureCookies: boolean;
}

let cachedConfig: AuthConfig | null = null;

/**
 * Parse a number from environment variable with validation
 */
function parseNumberEnv(
  variableName: string,
  defaultValue: number,
  options: { min?: number; max?: number } = {},
): number {
  const raw = process.env[variableName];
  if (raw == null) return defaultValue;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    console.warn(`Invalid number for ${variableName}: "${raw}", using default: ${defaultValue}`);
    return defaultValue;
  }

  if (options.min !== undefined && parsed < options.min) {
    console.warn(
      `${variableName} value ${parsed} is below minimum ${options.min}, using default: ${defaultValue}`,
    );
    return defaultValue;
  }

  if (options.max !== undefined && parsed > options.max) {
    console.warn(
      `${variableName} value ${parsed} is above maximum ${options.max}, using default: ${defaultValue}`,
    );
    return defaultValue;
  }

  return parsed;
}

/**
 * Parse a boolean from environment variable
 */
function parseBooleanEnv(variableName: string, defaultValue: boolean): boolean {
  const raw = process.env[variableName];
  if (raw == null) return defaultValue;

  const normalized = raw.toLowerCase().trim();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;

  console.warn(`Invalid boolean for ${variableName}: "${raw}", using default: ${defaultValue}`);
  return defaultValue;
}

/**
 * Validate a required string environment variable
 */
function requireStringEnv(variableName: string): string {
  const value = process.env[variableName];
  if (!value || typeof value !== 'string' || value.trim() === '') {
    const authError = AuthErrorHandler.handle(
      new Error(`${variableName} is required but not set or empty`),
      { action: 'loadConfig' },
    );
    throw authError;
  }
  return value.trim();
}

/**
 * Get optional string environment variable with default
 */
function getStringEnv(variableName: string, defaultValue: string): string {
  const value = process.env[variableName];
  return value && typeof value === 'string' && value.trim() !== '' ? value.trim() : defaultValue;
}

/**
 * Validate log level
 */
function parseLogLevel(
  value: string | undefined,
  defaultValue: 'error' | 'warn' | 'info' | 'debug' = 'error',
): 'error' | 'warn' | 'info' | 'debug' {
  if (!value) return defaultValue;
  const normalized = value.toLowerCase().trim();
  if (['error', 'warn', 'info', 'debug'].includes(normalized)) {
    return normalized as 'error' | 'warn' | 'info' | 'debug';
  }
  console.warn(`Invalid log level: "${value}", using default: ${defaultValue}`);
  return defaultValue;
}

/**
 * Load and validate all configuration
 */
function loadConfig(): AuthConfig {
  try {
    const config: AuthConfig = {
      // Required Subrite Configuration
      subriteClientId: requireStringEnv('NEXT_PUBLIC_SUBRITE_CLIENT_ID'),
      subriteClientSecret: requireStringEnv('SUBRITE_CLIENT_SECRET'),
      subriteUrl: requireStringEnv('NEXT_PUBLIC_SUBRITE_URL'),
      subriteApiUrl: requireStringEnv('SUBRITE_API_URL'),

      // NextAuth Configuration with defaults
      // LEVERAGING: 1-year Subrite refresh tokens allow longer session windows
      // JWT allows multiple 4h access token refreshes, session lasts a full work week
      sessionUpdateAge: parseNumberEnv('AUTH_SESSION_UPDATE_AGE', 2 * 60 * 60, { min: 15 * 60 }), // 2 hours, min 15 minutes
      sessionMaxAge: parseNumberEnv('AUTH_SESSION_MAX_AGE', 7 * 24 * 60 * 60, {
        min: 24 * 60 * 60,
      }), // 7 days, min 24 hours
      jwtMaxAge: parseNumberEnv('AUTH_JWT_MAX_AGE', 8 * 24 * 60 * 60, { min: 24 * 60 * 60 }), // 8 days (longer than 7-day session), min 24 hours
      refreshFailThreshold: parseNumberEnv('AUTH_REFRESH_FAIL_THRESHOLD', 2, { min: 1, max: 10 }),
      refreshFailWindowMs: parseNumberEnv('AUTH_REFRESH_FAIL_WINDOW_MS', 5 * 60 * 1000, {
        min: 2 * 60 * 1000,
      }), // 5 minutes, min 2 minutes

      // Subrite Specific Settings
      refreshFailureCooldownMs: parseNumberEnv('SUBRITE_REFRESH_FAILURE_COOLDOWN_MS', 15_000, {
        min: 5000,
      }), // 15 seconds, min 5 seconds
      refreshAheadMinutes: parseNumberEnv('SUBRITE_REFRESH_AHEAD_MINUTES', 15, { min: 5, max: 60 }), // 15 minutes, max 60 minutes
      profileInfoRevalidate: parseNumberEnv('SUBRITE_PROFILE_INFO_REVALIDATE', 60, { min: 30 }), // 60 seconds, min 30 seconds

      // Debug and Logging
      authDebug: parseBooleanEnv('AUTH_DEBUG', false),
      authLogErrors: parseBooleanEnv('AUTH_LOG_ERRORS', true),
      authLogLevel: parseLogLevel(process.env.AUTH_LOG_LEVEL, 'error'),

      // Environment
      nodeEnv: getStringEnv('NODE_ENV', 'development'),
      useSecureCookies: getStringEnv('NODE_ENV', 'development') === 'production',
    };

    // Additional validation
    try {
      new URL(config.subriteUrl);
    } catch {
      const authError = AuthErrorHandler.handle(
        new Error(`NEXT_PUBLIC_SUBRITE_URL is not a valid URL: ${config.subriteUrl}`),
        { action: 'loadConfig' },
      );
      throw authError;
    }

    try {
      new URL(config.subriteApiUrl);
    } catch {
      const authError = AuthErrorHandler.handle(
        new Error(`SUBRITE_API_URL is not a valid URL: ${config.subriteApiUrl}`),
        { action: 'loadConfig' },
      );
      throw authError;
    }

    return config;
  } catch (error) {
    if (error instanceof Error && error.name === 'AuthError') {
      throw error;
    }
    const authError = AuthErrorHandler.handle(error, { action: 'loadConfig' });
    throw authError;
  }
}

/**
 * Get the configuration singleton
 * Loads configuration once and caches it
 */
export function getConfig(): AuthConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  cachedConfig = loadConfig();
  return cachedConfig;
}

/**
 * Clear the cached configuration (useful for testing)
 */
export function clearConfigCache(): void {
  cachedConfig = null;
}

/**
 * Get Subrite OAuth configuration for the provider
 */
export function getSubriteOAuthConfig(): SubriteConfig {
  const config = getConfig();
  return {
    clientId: config.subriteClientId,
    clientSecret: config.subriteClientSecret,
    subriteUrl: config.subriteUrl,
    client: {
      token_endpoint_auth_method: 'client_secret_post',
    },
  };
}

/**
 * Get API URL with path
 */
export function getApiUrl(path: string): string {
  const config = getConfig();
  const baseUrl = config.subriteApiUrl.endsWith('/')
    ? config.subriteApiUrl.slice(0, -1)
    : config.subriteApiUrl;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${cleanPath}`;
}

/**
 * Check if debug mode is enabled
 */
export function isDebugMode(): boolean {
  return getConfig().authDebug;
}

/**
 * Check if in production environment
 */
export function isProduction(): boolean {
  return getConfig().nodeEnv === 'production';
}
