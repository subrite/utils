import fetchMock, { manageFetchMockGlobally } from '@fetch-mock/jest';
import { afterAll, afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals';
import {
  getSenders,
  getPETokens,
  getSegments,
  sendEmail,
  updateConsent,
  scheduleEmail,
  sendTestEmail,
} from '..';
import type {
  CommunicationChannel,
  ConsentPayload,
  EmailPayload,
  PETokens,
  ScheduleEmailPayload,
  Segment,
  TestEmailPayload,
} from '../types';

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

  describe('getSenders', () => {
    const mockData: CommunicationChannel[] = [
      { id: 1, senderName: 'test' },
      { id: 2, senderName: 'test2' },
    ];
    it('should fetch channels', async () => {
      const requestUrl =
        process.env.SUBRITE_API_URL + '/api/v1/communication-sender/get-communication-sender/email';
      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: mockData,
      });
      const channels = await getSenders();
      expect(channels).toEqual(mockData);
      expect(fetchMock).toHaveFetched(requestUrl);
    });
  });

  describe('getSegments', () => {
    const mockData: Segment[] = [
      { id: 1, name: 'test' },
      { id: 2, name: 'test2' },
    ];

    it('should fetch segments', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/segments/published';

      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: mockData,
      });

      const segments = await getSegments();
      expect(segments).toEqual(mockData);
      expect(fetchMock).toHaveFetched(requestUrl);
    });
  });

  describe('getPETokens', () => {
    const mockData: PETokens = {
      memberInfo: ['test'],
      myPageLink: ['test2'],
    };
    it('should fetch personalization tokens', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/tokens';
      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: mockData,
      });
      const tokens = await getPETokens();
      expect(tokens).toEqual(mockData);
      expect(fetchMock).toHaveFetched(requestUrl);
    });
  });

  describe('updateConsent', () => {
    const consentPayload: ConsentPayload = {
      email: 'test@skavlmedia.no',
      integrationId: '1',
      status: 'subscribed',
    };
    it('should update consent', async () => {
      const { integrationId, ...body } = consentPayload;

      const requestUrl = process.env.SUBRITE_API_URL + `/api/v1/consents/${integrationId}`;
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: body,
        response: '',
      });
      expect(() => updateConsent(consentPayload)).not.toThrow();
      expect(fetchMock).toHavePosted(requestUrl, {
        body: body,
        response: '',
      });
    });
  });

  describe('sendEmail', () => {
    const emailPayload: EmailPayload = {
      communicationType: 'marketing',
      name: 'test',
      consentId: null,
      senderId: 1,
      segmentId: 1,
      subject: 'test',
      emailPreviewText: 'test',
      emailContent: '<p>test</p>',
    };

    it('should send email', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/send';
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: emailPayload,
        response: { success: true },
      });
      expect(() => sendEmail(emailPayload)).not.toThrow();
      expect(fetchMock).toHavePosted(requestUrl, {
        body: emailPayload,
        response: {
          success: true,
        },
      });
    });
  });

  describe('scheduleEmail', () => {
    it('should schedule email', async () => {
      const emailPayload: ScheduleEmailPayload = {
        communicationType: 'marketing',
        name: 'test',
        consentId: null,
        senderId: 1,
        segmentId: 1,
        subject: 'test',
        emailPreviewText: 'test',
        emailContent: '<p>test</p>',
        scheduledAt: new Date().toISOString(),
      };

      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/schedule';
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: emailPayload,
        response: { success: true },
      });
      expect(() => scheduleEmail(emailPayload)).not.toThrow();
      expect(fetchMock).toHavePosted(requestUrl, {
        body: emailPayload,
        response: {
          success: true,
        },
      });
    });
  });

  describe('sendTestEmail', () => {
    it('should send test email', async () => {
      const emailPayload: TestEmailPayload = {
        communicationType: 'marketing',
        name: 'test',
        consentId: null,
        senderId: 1,
        segmentId: 1,
        subject: 'test',
        emailPreviewText: 'test',
        emailContent: '<p>test</p>',
        recipients: ['test@subrite.no'],
      };

      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/test';
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: emailPayload,
        response: { success: true },
      });
      expect(() => sendTestEmail(emailPayload)).not.toThrow();
      expect(fetchMock).toHavePosted(requestUrl, {
        body: emailPayload,
        response: {
          success: true,
        },
      });
    });
  });
});
