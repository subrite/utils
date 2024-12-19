'use client';

import React from 'react';
import { Session } from 'next-auth';
import { SessionProvider } from 'next-auth/react';

type Props = {
  children: React.ReactNode;
  session: Session | null;
};

export function SessionContextProviders({ children, session }: Props) {
  return <SessionProvider session={session as any}>{children}</SessionProvider>;
}
