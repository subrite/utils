'use server';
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
} from './types';
import { getConfig } from './utils';
import {
  ConsentSchema,
  EmailPayloadSchema,
  ScheduleEmailPayloadSchema,
  TestEmailPayloadSchema,
} from './schema';

if (!fetch) {
  throw new Error('fetch is not available. Please use a polyfill');
}

export async function getSenders(): Promise<CommunicationChannel[]> {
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

export async function getTemplates(): Promise<EmailTemplate[]> {
  const { baseUrl, headers } = getConfig();
  const requestUrl = `${baseUrl}/api/v1/communications/email/list`;
  const response = await fetch(requestUrl, {
    headers,
  });
  if (!response.ok) {
    throw new Error('Failed to fetch templates', {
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
  const requestUrl = `${baseUrl}/api/v1/communications/email/tokens`;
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

export async function getConsents(): Promise<Consent[]> {
  const { baseUrl, headers } = getConfig();
  const requestUrl = `${baseUrl}/api/v1/consents`;
  const response = await fetch(requestUrl, {
    headers,
  });

  if (!response.ok) {
    throw new Error('Failed to fetch consents', {
      cause: {
        status: response.status,
        body: await response.text(),
      },
    });
  }

  return response.json();
}

export async function updateConsent(consentPayload: ConsentPayload) {
  const { integrationId, ...data } = ConsentSchema.parse(consentPayload);

  const { baseUrl, headers } = getConfig();

  const requestUrl = `${baseUrl}/api/v1/consents/${integrationId}`;

  const response = await fetch(requestUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error('Failed to update consent', {
      cause: {
        status: response.status,
        body: await response.text(),
      },
    });
  }
  // This api does not return anything, so we return true
  return true;
}

export async function sendEmail(emailPayload: EmailPayload) {
  const data = EmailPayloadSchema.parse(emailPayload);

  const { baseUrl, headers } = getConfig();

  const requestUrl = `${baseUrl}/api/v1/communications/email/send`;

  const response = await fetch(requestUrl, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(data),
  });

  const resJson = await response.json();

  if (!response.ok) {
    console.error('subrite mail error:', resJson);
    throw new Error('Failed to send email', {
      cause: {
        status: response.status,
        body: resJson,
      },
    });
  }

  return resJson as {
    success: boolean;
    message: string;
    id: number;
  };
}

export async function scheduleEmail(scheduleEmailPayload: ScheduleEmailPayload) {
  const data = ScheduleEmailPayloadSchema.parse(scheduleEmailPayload);

  const { baseUrl, headers } = getConfig();

  const requestUrl = `${baseUrl}/api/v1/communications/email/schedule`;

  const response = await fetch(requestUrl, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(data),
  });

  const resJson = await response.json();

  if (!response.ok) {
    console.error('subrite mail error:', resJson);
    throw new Error('Failed to schedule email', {
      cause: {
        status: response.status,
        body: resJson,
      },
    });
  }

  return resJson as {
    success: boolean;
    message: string;
    id: number;
  };
}

export async function updateEmail(id: number, scheduleEmailPayload: Partial<ScheduleEmailPayload>) {
  const data = ScheduleEmailPayloadSchema.parse(scheduleEmailPayload);

  const { baseUrl, headers } = getConfig();

  const requestUrl = `${baseUrl}/api/v1/communications/email/edit/${id}`;

  const response = await fetch(requestUrl, {
    method: 'PATCH',
    headers: headers,
    body: JSON.stringify(data),
  });

  const resJson = await response.json();

  if (!response.ok) {
    console.error('subrite mail error:', resJson);
    throw new Error('Failed to update email', {
      cause: {
        status: response.status,
        body: resJson,
      },
    });
  }

  return resJson as {
    success: boolean;
    message: string;
    id: number;
  };
}

export async function sendTestEmail(testEmailPayload: TestEmailPayload) {
  const data = TestEmailPayloadSchema.parse(testEmailPayload);

  const { baseUrl, headers } = getConfig();

  const requestUrl = `${baseUrl}/api/v1/communications/email/test`;

  const response = await fetch(requestUrl, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(data),
  });

  const resJson = await response.json();

  if (!response.ok) {
    console.error('subrite mail error:', resJson);
    throw new Error('Failed to send test email', {
      cause: {
        status: response.status,
        body: resJson,
      },
    });
  }
  return resJson as {
    success: boolean;
    message: string;
  };
}
