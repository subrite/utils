// Global test utilities type declarations

declare global {
  function setValidTestEnv(): void;
  function createMockToken(overrides?: any): { user: any };
  function createMockSubriteUser(overrides?: any): any;
  function createMockAuthError(
    code:
      | 'NETWORK_ERROR'
      | 'INVALID_TOKEN'
      | 'EXPIRED_TOKEN'
      | 'REFRESH_FAILED'
      | 'CONFIG_ERROR'
      | 'UNKNOWN_ERROR',
    message: string,
  ): {
    code:
      | 'NETWORK_ERROR'
      | 'INVALID_TOKEN'
      | 'EXPIRED_TOKEN'
      | 'REFRESH_FAILED'
      | 'CONFIG_ERROR'
      | 'UNKNOWN_ERROR';
    message: string;
    name: string;
  };
  function createMockAdapterUser(overrides?: any): any;

  var fetch: jest.MockedFunction<typeof fetch>;
}

export {};
