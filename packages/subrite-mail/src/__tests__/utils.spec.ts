import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { getConfig } from '../utils';

const TEST_SUBRITE_M2M_TOKEN = 'test-token';
const TEST_SUBRITE_API_URL = 'https://test.subrite.no';

describe('getConfig', () => {
  describe('config loading', () => {
    beforeEach(() => {
      global.subriteMailSDKConfig = undefined;
      process.env.SUBRITE_M2M_TOKEN = TEST_SUBRITE_M2M_TOKEN;
      process.env.SUBRITE_API_URL = TEST_SUBRITE_API_URL;
      process.env.SUBRITE_API_URL_WARNING = 'false';
    });

    it('should load config properly', () => {
      const config = getConfig();
      expect(config.baseUrl).toBe(TEST_SUBRITE_API_URL);
      expect(config.m2mToken).toBe(TEST_SUBRITE_M2M_TOKEN);
      expect(config.headers).toEqual({
        Authorization: `Bearer ${config.m2mToken}`,
        'Content-Type': 'application/json',
      });
    });

    it('should throw error when SUBRITE_M2M_TOKEN is not set', () => {
      delete process.env.SUBRITE_M2M_TOKEN;
      expect(() => getConfig()).toThrowError('SUBRITE_M2M_TOKEN is required');
    });

    it('should use default baseUrl when SUBRITE_API_URL is not set', () => {
      delete process.env.SUBRITE_API_URL;
      const config = getConfig();
      expect(config.baseUrl).toBe('https://api.subrite.no');
    });

    it('should use default baseUrl when SUBRITE_API_URL is empty', () => {
      process.env.SUBRITE_API_URL = '';
      const config = getConfig();
      expect(config.baseUrl).toBe('https://api.subrite.no');
    });

    it('should use default baseUrl when SUBRITE_API_URL is null', () => {
      process.env.SUBRITE_API_URL = null as any;
      const config = getConfig();
      expect(config.baseUrl).toBe('https://api.subrite.no');
    });

    it('should use default baseUrl when SUBRITE_API_URL is undefined', () => {
      delete process.env.SUBRITE_API_URL;
      const config = getConfig();
      expect(config.baseUrl).toBe('https://api.subrite.no');
    });

    it('should use default baseUrl when SUBRITE_API_URL is not a valid URL', () => {
      process.env.SUBRITE_API_URL = 'invalid-url';
      const config = getConfig();
      expect(config.baseUrl).toBe('https://api.subrite.no');
    });

    it('should warn when SUBRITE_API_URL is not set', () => {
      delete process.env.SUBRITE_API_URL;
      delete process.env.SUBRITE_API_URL_WARNING;
      const warnSpy = (jest.spyOn(console, 'warn') as any).mockImplementation();
      getConfig();
      expect(warnSpy).toBeCalledWith(
        'SUBRITE_API_URL is not set or invalid. Defaulting to https://api.subrite.no',
      );
      warnSpy.mockRestore;
    });
  });

  describe('config caching', () => {
    beforeAll(() => {
      global.subriteMailSDKConfig = undefined;
      process.env.SUBRITE_M2M_TOKEN = TEST_SUBRITE_M2M_TOKEN;
      process.env.SUBRITE_API_URL = TEST_SUBRITE_API_URL;
    });
    it('should cache config after first load', () => {
      const config1 = getConfig();
      process.env.SUBRITE_M2M_TOKEN = 'whatever';
      const config2 = getConfig();
      expect(config1).toBe(config2);

      delete global.subriteMailSDKConfig;

      const config3 = getConfig();
      expect(config1).not.toBe(config3);
    });
  });
});
