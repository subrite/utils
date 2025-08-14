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
  sendTestEmailById,
  getConsents,
  getTemplates,
  scheduleEmailById,
} from '..';
import type {
  CommunicationChannel,
  Consent,
  ConsentPayload,
  EmailPayload,
  EmailTemplate,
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
      {
        id: 1,
        senderName: 'test',
        senderEmail: 'test@test.no',
        communicationChannel: 'email',
        replyTo: null,
        metaData: null,
        createdAt: '2021-01-01',
      },
      {
        id: 2,
        senderName: 'test2',
        senderEmail: 'test2@test.no',
        communicationChannel: 'email',
        replyTo: null,
        metaData: null,
        createdAt: '2021-01-01',
      },
    ];

    it('should fetch channels', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/senders';
      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: mockData,
      });
      const channels = await getSenders();
      expect(channels).toEqual(mockData);
      expect(fetchMock).toHaveFetched(requestUrl);
    });

    it('should throw error if request fails', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/senders';
      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: { status: 500, body: 'Internal server error' },
      });
      await expect(getSenders()).rejects.toThrowError('Failed to fetch channels');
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

    it('should throw error if request fails', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/segments/published';

      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: { status: 500, body: 'Internal server error' },
      });
      await expect(getSegments()).rejects.toThrowError('Failed to fetch segments');
      expect(fetchMock).toHaveFetched(requestUrl);
    });
  });

  describe('getTemplates', () => {
    const mockData: EmailTemplate[] = [
      {
        id: 1,
        createdAt: '2023-01-01',
        metaData: null,
        name: 'test',
        templateType: 'marketing',
        communicationChannel: 'email',
        locale: 'en',
        template: '<p>test</p>',
      },
    ];

    it('should fetch templates', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/list';

      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: mockData,
      });

      const templates = await getTemplates();
      expect(templates).toEqual(mockData);
      expect(fetchMock).toHaveFetched(requestUrl);
    });

    it('should throw error if request fails', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/list';
      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: { status: 500, body: 'Internal server error' },
      });
      await expect(getTemplates()).rejects.toThrow();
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

    it('should throw error if request fails', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/tokens';
      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: { status: 500, body: 'Internal server error' },
      });
      await expect(getPETokens()).rejects.toThrowError('Failed to fetch personalization tokens');
      expect(fetchMock).toHaveFetched(requestUrl);
    });
  });

  describe('getConsents', () => {
    const mockData: Consent[] = [
      {
        id: 1,
        title: 'test',
        description: 'test',
        image: null,
        status: true,
        purpose: 'test',
        frequency: 'test',
        showOnCheckoutPage: true,
        showOnMyPage: true,
        createdAt: '2023-01-01',
        integrationId: '1',
        metaData: null,
        newsletterProviderConfigId: null,
        newsletterProviderConfig: null,
      },
    ];

    it('should fetch consents', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/consents';

      fetchMock.route({
        url: requestUrl,
        method: 'GET',
        response: mockData,
      });
      const consents = await getConsents();
      expect(consents).toEqual(mockData);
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

    it('should throw error if request fails', async () => {
      const { integrationId, ...body } = consentPayload;

      const requestUrl = process.env.SUBRITE_API_URL + `/api/v1/consents/${integrationId}`;
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: body,
        response: { status: 500, body: 'Internal server error' },
      });
      await expect(updateConsent(consentPayload)).rejects.toThrowError('Failed to update consent');
      expect(fetchMock).toHavePosted(requestUrl, {
        body: body,
        response: { status: 500, body: 'Internal server error' },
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

    it('should throw error if request fails', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/send';
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: emailPayload,
        response: new Response('Internal server error', { status: 500 }),
      });
      await expect(sendEmail(emailPayload)).rejects.toThrow();
    });
  });

  describe('scheduleEmail', () => {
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
      timeZone: 'UTC',
    };

    it('should schedule email', async () => {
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

    it('should throw error if request fails', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/schedule';
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: emailPayload,
        response: new Response('Internal server error', { status: 500 }),
      });
      await expect(scheduleEmail(emailPayload)).rejects.toThrow();
    });
  });

  describe('sendTestEmail', () => {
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
    it('should send test email', async () => {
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

    it('should throw error if request fails', async () => {
      const requestUrl = process.env.SUBRITE_API_URL + '/api/v1/communications/email/test';
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: emailPayload,
        response: new Response('Internal server error', { status: 500 }),
      });
      await expect(sendTestEmail(emailPayload)).rejects.toThrow();
    });
  });

  describe('sendTestEmailById', () => {
    const emailPayload: TestEmailPayload = {
      communicationType: 'marketing',
      subject: 'test',
      emailPreviewText: 'test',
      emailContent: '<p>test</p>',
      recipients: ['test@subrite.no'],
      name: 'test',
      consentId: null,
      senderId: 1,
      segmentId: 1,
    };
    const mockEmailId = '1';

    it('should send test email', async () => {
      const requestUrl =
        process.env.SUBRITE_API_URL + `/api/v1/communications/${mockEmailId}/email/test`;
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: emailPayload,
        response: { success: true },
      });
      expect(() => sendTestEmailById(mockEmailId, emailPayload)).not.toThrow();
      expect(fetchMock).toHavePosted(requestUrl, {
        body: emailPayload,
        response: {
          success: true,
        },
      });
    });

    it('should throw error if request fails', async () => {
      const requestUrl =
        process.env.SUBRITE_API_URL + `/api/v1/communications/${mockEmailId}/email/test`;
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: emailPayload,
        response: new Response('Internal server error', { status: 500 }),
      });
      await expect(sendTestEmailById(mockEmailId, emailPayload)).rejects.toThrow();
    });
  });

  describe('scheduleEmailById', () => {
    const mockEmailId = '1';
    const scheduleEmailPayload: ScheduleEmailPayload = {
      communicationType: 'marketing',
      name: 'test',
      consentId: null,
      senderId: 1,
      segmentId: 1,
      subject: 'test',
      emailPreviewText: 'test',
      emailContent: '<p>test</p>',
      scheduledAt: new Date().toISOString(),
      timeZone: 'UTC',
    };

    it('should update email', async () => {
      const requestUrl =
        process.env.SUBRITE_API_URL + `/api/v1/communications/${mockEmailId}/email/schedule`;
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: scheduleEmailPayload,
        response: { success: true },
      });
      expect(() => scheduleEmailById(mockEmailId, scheduleEmailPayload)).not.toThrow();
      expect(fetchMock).toHavePosted(requestUrl, {
        body: scheduleEmailPayload,
        response: {
          success: true,
        },
      });
    });

    it('should throw error if request fails', async () => {
      const requestUrl =
        process.env.SUBRITE_API_URL + `/api/v1/communications/${mockEmailId}/email/schedule`;
      fetchMock.route({
        url: requestUrl,
        method: 'POST',
        body: scheduleEmailPayload,
        response: new Response('Internal server error', { status: 500 }),
      });
      await expect(scheduleEmailById(mockEmailId, scheduleEmailPayload)).rejects.toThrow();
    });
  });
});
