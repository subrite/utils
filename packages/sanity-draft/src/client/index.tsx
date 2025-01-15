'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { disableDraftMode } from '../actions';

export function DisableDraftMode({ className }: { className: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (window !== window.parent || !!window.opener) {
    return null;
  }

  const disable = () =>
    startTransition(async () => {
      await disableDraftMode();
      router.refresh();
    });

  return (
    <button type="button" onClick={disable} className={className}>
      {pending ? 'Disabling...' : 'Disable preview mode'}
    </button>
  );
}
