import { z } from 'zod';

export const ConsentSchema = z.object({
  integrationId: z.string(),
  status: z.enum(['subscribed', 'unsubscribed']),
  email: z.string().email(),
});

export const EmailPayloadSchema = z.object({
  communicationType: z.enum(['marketing', 'information']),
  name: z.string(),
  senderId: z.number(),
  consentId: z.number().nullable(),
  segmentId: z.number(),
  subject: z.string(),
  emailPreviewText: z.string(),
  emailContent: z.string(),
});

export const TestEmailPayloadSchema = EmailPayloadSchema.extend({
  id: z.number().optional(),
  recipients: z.array(z.string().email()),
});

export const ScheduleEmailPayloadSchema = EmailPayloadSchema.extend({
  scheduledAt: z.string().datetime(),
  timeZone: z.string(),
});

export const ConfigSchema = z.object({
  m2mToken: z.string(),
  baseUrl: z.string().optional().default('https://api.subrite.no'),
  headers: z.record(z.string()).optional(),
});
