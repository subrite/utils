# @skavl-media/subrite-mail

Easily send, schedule, and manage emails in your Node.js applications using the Subrite API. This package provides a simple interface for transactional and marketing email workflows, including consent management and template support.

## Table of Contents

- [Features](#features)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage Examples](#usage-examples)
  - [1. Sending an Email](#1-sending-an-email)
  - [2. Scheduling an Email](#2-scheduling-an-email)
  - [3. Sending a Test Email](#3-sending-a-test-email)
  - [4. Managing User Consents](#4-managing-user-consents)
  - [5. Fetching Senders, Segments, Templates, and Tokens](#5-fetching-senders-segments-templates-and-tokens)
  - [6. Types](#6-types)
- [Environment Variables](#environment-variables)

## Features

- **Send emails**: Deliver transactional or marketing emails to your users.
- **Schedule emails**: Set up emails to be sent at a future date and time.
- **Test emails**: Send test emails to verify your templates and content.
- **Manage consents**: Fetch and update user consent preferences.
- **Fetch resources**: Retrieve available senders, segments, templates, and personalization tokens.

## Installation

Install with your favorite package manager:

```bash
pnpm add @skavl-media/subrite-mail
# or
yarn add @skavl-media/subrite-mail
# or
npm install @skavl-media/subrite-mail
```

## Configuration

Before using the package, set the following environment variables in your project. You can set them in your `.env` file. (This package does not load .env file automatically, your framework might do it for you or you can use dotenv package to load it.)

- `SUBRITE_M2M_TOKEN` (**required**): Your Subrite Machine-to-Machine token for authentication.
- `SUBRITE_API_URL` (optional): The base URL for the Subrite API. Defaults to `https://api.subrite.no` if not set.

Example `.env` file:

```
SUBRITE_M2M_TOKEN=your-m2m-token-here
SUBRITE_API_URL=https://api.subrite.no
```

## What is Consent?

Consent refers to a user's explicit permission to receive certain types of emails, such as marketing or informational messages. In compliance with privacy regulations and best practices, marketing emails will only be sent to users who have given that specific consent. The `consentId` you provide when sending a marketing email must correspond to a consent that the recipient has agreed to.

You can fetch the list of available consents for your account using the `getConsents` function. When sending marketing emails, only users who have opted in to the specified consent will receive the email.

For example, if you use a `consentId` for "Newsletter", only users who have agreed to receive newsletters will be included in the recipient list for that email.

## Usage Examples

### 1. Sending an Email

> **Note:** When `communicationType` is `'marketing'`, a valid `consentId` is **required**. Use a consent ID from your available consents (see `getConsents`).

```ts
import { sendEmail } from '@skavl-media/subrite-mail';

await sendEmail({
  communicationType: 'marketing', // or 'information'
  name: 'Welcome Email',
  senderId: 123, // ID of the sender (see getSenders)
  consentId: 789, // REQUIRED for marketing (see getConsents)
  segmentId: 456, // ID of the recipient segment (see getSegments)
  subject: 'Welcome to Skavl!',
  emailPreviewText: 'Start your journey with us',
  emailContent: '<h1>Hello!</h1><p>Thanks for joining Skavl.</p>',
});
```

#### Example: Sending an Information Email

> **Note:** For `communicationType: 'information'`, `consentId` can be `null` if not required by your use case.

```ts
import { sendEmail } from '@skavl-media/subrite-mail';

await sendEmail({
  communicationType: 'information',
  name: 'Account Update',
  senderId: 123, // ID of the sender (see getSenders)
  consentId: null, // Allowed for information type
  segmentId: 456, // ID of the recipient segment (see getSegments)
  subject: 'Your Account Has Been Updated',
  emailPreviewText: 'We have updated your account details',
  emailContent: '<p>Your account information has been updated successfully.</p>',
});
```

### 2. Scheduling an Email

> **Note:** When `communicationType` is `'marketing'`, a valid `consentId` is **required**. Use a consent ID from your available consents (see `getConsents`).

Schedule an email to be sent at a specific date and time:

```ts
import { scheduleEmail } from '@skavl-media/subrite-mail';

await scheduleEmail({
  communicationType: 'marketing',
  name: 'Event Reminder',
  senderId: 123,
  consentId: 789, // REQUIRED for marketing (see getConsents)
  segmentId: 456,
  subject: "Don't Miss Our Event!",
  emailPreviewText: 'Event starts soon',
  emailContent: '<p>See you at the event!</p>',
  scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours from now
  timeZone: 'Europe/Oslo',
});
```

### 3. Sending a Test Email

> **Note:** When `communicationType` is `'marketing'`, a valid `consentId` is **required**. Use a consent ID from your available consents (see `getConsents`).

Send a test email to one or more addresses to preview your content:

```ts
import { sendTestEmail } from '@skavl-media/subrite-mail';

await sendTestEmail({
  communicationType: 'marketing',
  name: 'Test Email',
  senderId: 123,
  consentId: 789, // REQUIRED for marketing (see getConsents)
  segmentId: 456,
  subject: 'Test Email',
  emailPreviewText: 'This is a test',
  emailContent: '<p>This is a test email.</p>',
  recipients: ['test@example.com', 'another@example.com'],
});
```

### 4. Managing User Consents

Fetch all available consents and update a user's consent status:

```ts
import { getConsents, updateConsent } from '@skavl-media/subrite-mail';

// Fetch all consent list
const consents = await getConsents();

// Update a user's consent for a specific list (integrationId is the list id)
await updateConsent({
  integrationId: 'your-integration-id',
  status: true, // or false
  // ...other required consent fields
});
```

### 5. Fetching Senders, Segments, Templates, and Tokens

Retrieve available senders, recipient segments, email templates, and personalization tokens for your account.

```ts
import { getSenders, getSegments, getTemplates, getPETokens } from '@skavl-media/subrite-mail';

const senders = await getSenders(); // List of available sender addresses
const segments = await getSegments(); // List of recipient segments
const templates = await getTemplates(); // List of email templates
const tokens = await getPETokens(); // Personalization tokens for templates
```

### 6. Types

All types are exported from the package.
Example of how to import types:

```ts
import type {
  EmailPayload,
  ScheduleEmailPayload,
  TestEmailPayload,
  EmailResponse,
  CommunicationChannel,
  Segment,
  EmailTemplate,
  Consent,
  ConsentPayload,
  PETokens,
} from '@skavl-media/subrite-mail';
```

## Environment Variables

- `SUBRITE_M2M_TOKEN` (**required**): Your Subrite Machine-to-Machine token for authentication.
- `SUBRITE_API_URL` (optional): The base URL for the Subrite API. Defaults to `https://api.subrite.no`.
