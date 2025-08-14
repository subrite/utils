/**
 * Jest test setup file
 * This file is run before each test file
 */

// Mock console methods to avoid noise in tests
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;
const originalConsoleInfo = console.info;
const originalConsoleLog = console.log;
const originalConsoleDebug = console.debug;

beforeEach(() => {
  // Mock console methods to capture them in tests
  console.error = jest.fn();
  console.warn = jest.fn();
  console.info = jest.fn();
  console.log = jest.fn();
  console.debug = jest.fn();

  // Clear all environment variables that might affect tests
  delete (process.env as any).NEXT_PUBLIC_SUBRITE_CLIENT_ID;
  delete (process.env as any).SUBRITE_CLIENT_SECRET;
  delete (process.env as any).NEXT_PUBLIC_SUBRITE_URL;
  delete (process.env as any).SUBRITE_API_URL;
  delete (process.env as any).AUTH_SESSION_UPDATE_AGE;
  delete (process.env as any).AUTH_SESSION_MAX_AGE;
  delete (process.env as any).AUTH_JWT_MAX_AGE;
  delete (process.env as any).AUTH_REFRESH_FAIL_THRESHOLD;
  delete (process.env as any).AUTH_REFRESH_FAIL_WINDOW_MS;
  delete (process.env as any).SUBRITE_REFRESH_FAILURE_COOLDOWN_MS;
  delete (process.env as any).SUBRITE_REFRESH_AHEAD_MINUTES;
  delete (process.env as any).SUBRITE_PROFILE_INFO_REVALIDATE;
  delete (process.env as any).AUTH_DEBUG;
  delete (process.env as any).AUTH_LOG_ERRORS;
  delete (process.env as any).AUTH_LOG_LEVEL;
  delete (process.env as any).NODE_ENV;
});

afterEach(() => {
  // Restore original console methods
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
  console.info = originalConsoleInfo;
  console.log = originalConsoleLog;
  console.debug = originalConsoleDebug;

  // Clear any module cache that might interfere with tests
  jest.clearAllMocks();
});

// Global test utilities
(global as any).setValidTestEnv = () => {
  process.env.NEXT_PUBLIC_SUBRITE_CLIENT_ID = 'test-client-id';
  process.env.SUBRITE_CLIENT_SECRET = 'test-client-secret';
  process.env.NEXT_PUBLIC_SUBRITE_URL = 'https://test.subrite.com';
  process.env.SUBRITE_API_URL = 'https://api.test.subrite.com';
};

(global as any).createMockToken = (overrides = {}) => ({
  user: {
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    accessTokenExpires: Date.now() + 60 * 60 * 1000, // 1 hour from now
    id: 'test-user-id',
    email: 'test@example.com',
    tokenVersion: 1,
    ...overrides,
  },
});

(global as any).createMockSubriteUser = (overrides = {}) => ({
  id: 'test-user-id',
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
  accessTokenExpires: Date.now() + 60 * 60 * 1000,
  email: 'test@example.com',
  nickName: 'TestUser',
  fullName: 'Test User',
  tokenVersion: 1,
  profileLastUpdated: Date.now(),
  ...overrides,
});

(global as any).createMockAuthError = (
  code:
    | 'NETWORK_ERROR'
    | 'INVALID_TOKEN'
    | 'EXPIRED_TOKEN'
    | 'REFRESH_FAILED'
    | 'CONFIG_ERROR'
    | 'UNKNOWN_ERROR',
  message: string,
) => ({
  code,
  message,
  name: 'AuthError',
});

(global as any).createMockAdapterUser = (overrides = {}) => ({
  id: 'test-user-id',
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
  accessTokenExpires: Date.now() + 60 * 60 * 1000,
  email: 'test@example.com',
  ...overrides,
});

// Mock fetch globally
(global as any).fetch = jest.fn();
