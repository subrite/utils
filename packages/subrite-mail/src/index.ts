import type {
  CommunicationChannel,
  ConsentPayload,
  EmailPayload,
  PETokens,
  Segment,
} from './types';
import { getConfig } from './utils';

if (!fetch) {
  throw new Error('fetch is not available. Please use a polyfill');
}

export async function getChannels(): Promise<CommunicationChannel[]> {
  const { baseUrl, headers } = getConfig();
  const requestUrl = `${baseUrl}/api/v1/communication-sender/get-communication-sender/email`;
  const response = await fetch(requestUrl, {
    headers,
  });

  if (!response.ok) {
    throw new Error('Failed to fetch channels', {
      cause: {
        status: response.status,
        body: await response.text(),
      },
    });
  }

  return response.json();
}

export async function getSegments(): Promise<Segment[]> {
  const { baseUrl, headers } = getConfig();
  const requestUrl = `${baseUrl}/api/v1/segments/published`;
  const response = await fetch(requestUrl, {
    headers,
  });

  if (!response.ok) {
    throw new Error('Failed to fetch segments', {
      cause: {
        status: response.status,
        body: await response.text(),
      },
    });
  }

  return response.json();
}

export async function getPETokens(): Promise<PETokens> {
  const { baseUrl, headers } = getConfig();
  const requestUrl = `${baseUrl}/api/v1/communications/email/personalized-tokens`;
  const response = await fetch(requestUrl, {
    headers,
  });

  if (!response.ok) {
    throw new Error('Failed to fetch personalization tokens', {
      cause: {
        status: response.status,
        body: await response.text(),
      },
    });
  }

  return response.json();
}

export async function updateConsent(integrationId: string, consent: ConsentPayload) {
  const { baseUrl, headers } = getConfig();
  const requestUrl = `${baseUrl}/api/v1/consents/${integrationId}`;
  const response = await fetch(requestUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(consent),
  });

  if (!response.ok) {
    throw new Error('Failed to update consent', {
      cause: {
        status: response.status,
        body: await response.text(),
      },
    });
  }
  return response.json();
}

// TODO: Add type for response
export async function sendEmail(emailPayload: EmailPayload) {
  const { baseUrl, headers } = getConfig();
  const requestUrl = `${baseUrl}/api/v1/communications/send-email`;
  const response = await fetch(requestUrl, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(emailPayload),
  });

  if (!response.ok) {
    throw new Error('Failed to send email', {
      cause: {
        status: response.status,
        body: await response.text(),
      },
    });
  }

  return response.json();
}
