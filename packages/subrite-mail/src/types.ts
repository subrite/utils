import z from 'zod';
import { ConfigSchema, ConsentSchema, EmailPayloadSchema, ScheduleEmailPayloadSchema, TestEmailPayloadSchema } from './schema';

declare global {
  var subriteMailSDKConfig: Config | undefined;
}

export type CommunicationChannel = {
  senderName: string;
  id: number;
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
