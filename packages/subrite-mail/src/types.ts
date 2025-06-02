import z from 'zod';
import {
  ConfigSchema,
  ConsentSchema,
  EmailPayloadSchema,
  ScheduleEmailPayloadSchema,
  TestEmailPayloadSchema,
} from './schema';

declare global {
  var subriteMailSDKConfig: Config | undefined;
}

export type CommunicationChannel = {
  id: number;
  createdAt: string;
  communicationChannel: 'email' | 'sms';
  senderEmail: string;
  senderName: string;
  replyTo: null | string;
  metaData: null | object;
};

export type Segment = {
  id: number;
  name: string;
};

export type PETokens = {
  memberInfo: string[];
  myPageLink: string[];
};

export type Config = z.infer<typeof ConfigSchema>;

export type ConsentPayload = z.infer<typeof ConsentSchema>;

export type EmailPayload = z.infer<typeof EmailPayloadSchema>;

export type TestEmailPayload = z.infer<typeof TestEmailPayloadSchema>;

export type ScheduleEmailPayload = z.infer<typeof ScheduleEmailPayloadSchema>;

export type Consent = {
  id: number;
  title: string;
  description: string;
  image: null | string;
  status: boolean;
  purpose: string;
  frequency: string;
  showOnCheckoutPage: boolean;
  showOnMyPage: boolean;
  createdAt: string;
  integrationId: string;
  metaData: null | object;
  newsletterProviderConfigId: null | string;
  newsletterProviderConfig: null | string;
};

export type EmailTemplate = {
  id: number;
  createdAt: string;
  metaData: null | object;
  name: string;
  templateType: 'automation' | 'crm' | 'marketing' | 'otp' | 'information' | 'emailStandard';
  communicationChannel: 'email' | 'sms';
  locale: 'en' | 'no';
  template: string;
};

export type EmailResponse = {
  success: boolean;
  message: string;
  id: number;
};
