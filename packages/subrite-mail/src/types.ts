declare global {
  var subriteMailSDKConfig: Config | undefined;
}

export type Config = {
  m2mToken: string;
  baseUrl: string;
  headers?: Record<string, string>;
};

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

export type ConsentPayload = {
  status: 'subscribed' | 'unsubscribed';
  email: string;
};

export type EmailPayload = {
  communicationType: 'marketing' | 'information';
  name: string;
  senderId: number;
  consentId: number | null;
  segmentId: number;
  subject: string;
  emailPreviewText: string;
  emailContent: string; // HTML is supported
};
