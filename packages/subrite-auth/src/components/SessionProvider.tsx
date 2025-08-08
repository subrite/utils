'use client';

import React from 'react';
import { Session } from 'next-auth';
import { SessionProvider } from 'next-auth/react';

type Props = {
  children: React.ReactNode;
  session: Session | null;
  refetchOnWindowFocus?: boolean;
  refetchInterval?: number;
};

export function SessionContextProviders({
  children,
  session,
  refetchOnWindowFocus = false,
  refetchInterval = 0,
}: Props) {
  return (
    <SessionProvider
      session={session}
      refetchOnWindowFocus={refetchOnWindowFocus}
      refetchInterval={refetchInterval}
    >
      {children}
    </SessionProvider>
  );
}
