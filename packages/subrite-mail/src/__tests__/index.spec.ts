import { afterAll, afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { getSegments } from '..';
import fetchMock, { manageFetchMockGlobally } from '@fetch-mock/jest';

describe('exports', () => {
  beforeAll(() => {
    manageFetchMockGlobally(jest);
    process.env.SUBRITE_M2M_TOKEN = 'test-token';
    process.env.SUBRITE_API_URL = 'https://test.subrite.no';
    fetchMock.mockGlobal();
  });

  afterEach(() => {
    fetchMock.mockReset();
  });

  afterAll(() => {
    delete process.env.SUBRITE_M2M_TOKEN;
    delete process.env.SUBRITE_API_URL;
  });

  describe('getSegments', () => {
    it('should fetch segments', async () => {
      const mockData = [
        { id: 1, name: 'test' },
        { id: 2, name: 'test2' },
      ];
      fetchMock.get(
        process.env.SUBRITE_API_URL + '/api/v1/segments/published',
        new Response(JSON.stringify(mockData), {
          status: 200,
        }),
      );
      const segments = await getSegments();
      expect(segments).toEqual([
        { id: 1, name: 'test' },
        { id: 2, name: 'test2' },
      ]);
      expect(fetchMock).toHaveFetched(process.env.SUBRITE_API_URL + '/api/v1/segments/published');
    });
  });
});
