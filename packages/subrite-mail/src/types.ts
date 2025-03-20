declare global {
  var subriteMailSDKConfig:
    | {
        m2mToken: string;
        baseUrl: string;
        headers?: Record<string, string>;
      }
    | undefined;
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
