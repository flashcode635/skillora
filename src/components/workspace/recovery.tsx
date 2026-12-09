'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { AuthButton } from '@/app/auth-button';

export function ProfileRecovery({ status }: { status: 'reconnect' | 'unavailable' }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return status === 'reconnect' ? (
    <div className="workspace-recovery">
      <h2>Reconnect GitHub</h2>
      <p>Skillora couldn’t match your session to a linked GitHub account. Sign in with the GitHub account you want to use.</p>
      <AuthButton reconnect />
    </div>
  ) : (
    <div className="workspace-recovery">
      <h2>GitHub profile temporarily unavailable</h2>
      <p>We couldn’t look up your public GitHub profile. Try again to continue.</p>
      <Button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        {pending ? 'Checking GitHub…' : 'Retry GitHub connection'}
      </Button>
    </div>
  );
}
