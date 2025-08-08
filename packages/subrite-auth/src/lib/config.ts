import { AuthErrorHandler } from './errorHandler';

/**
 * Centralized configuration utility for the Subrite Auth package
 * Loads and validates all environment variables in one place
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
  authLogLevel: 'error' | 'warn' | 'debug';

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
function parseLogLevel(value: string | undefined): 'error' | 'warn' | 'debug' {
  if (!value) return 'error';
  const normalized = value.toLowerCase().trim();
  if (['error', 'warn', 'debug'].includes(normalized)) {
    return normalized as 'error' | 'warn' | 'debug';
  }
  console.warn(`Invalid log level: "${value}", using default: error`);
  return 'error';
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
      sessionUpdateAge: parseNumberEnv('AUTH_SESSION_UPDATE_AGE', 6 * 60 * 60, { min: 60 }), // 6 hours, min 1 minute
      sessionMaxAge: parseNumberEnv('AUTH_SESSION_MAX_AGE', 60 * 60 * 24 * 30, { min: 3600 }), // 30 days, min 1 hour
      jwtMaxAge: parseNumberEnv('AUTH_JWT_MAX_AGE', 24 * 60 * 60, { min: 300 }), // 24 hours, min 5 minutes
      refreshFailThreshold: parseNumberEnv('AUTH_REFRESH_FAIL_THRESHOLD', 3, { min: 1, max: 10 }),
      refreshFailWindowMs: parseNumberEnv('AUTH_REFRESH_FAIL_WINDOW_MS', 5 * 60 * 1000, {
        min: 60000,
      }), // 5 minutes, min 1 minute

      // Subrite Specific Settings
      refreshFailureCooldownMs: parseNumberEnv('SUBRITE_REFRESH_FAILURE_COOLDOWN_MS', 30_000, {
        min: 1000,
      }), // 30 seconds, min 1 second
      refreshAheadMinutes: parseNumberEnv('SUBRITE_REFRESH_AHEAD_MINUTES', 10, { min: 1, max: 60 }), // 10 minutes, max 1 hour
      profileInfoRevalidate: parseNumberEnv('SUBRITE_PROFILE_INFO_REVALIDATE', 60, { min: 0 }), // 60 seconds, min 0

      // Debug and Logging
      authDebug: parseBooleanEnv('AUTH_DEBUG', false),
      authLogErrors: parseBooleanEnv('AUTH_LOG_ERRORS', true),
      authLogLevel: parseLogLevel(process.env.AUTH_LOG_LEVEL),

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
export function getSubriteOAuthConfig() {
  const config = getConfig();
  return {
    clientId: config.subriteClientId,
    clientSecret: config.subriteClientSecret,
    subriteUrl: config.subriteUrl,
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
