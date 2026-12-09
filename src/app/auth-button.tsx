'use client';

import { useState, type ComponentProps } from 'react';
import { ArrowUpRight, GitBranch, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';

type AuthButtonProps = Pick<ComponentProps<typeof Button>, 'className' | 'variant' | 'size'> & {
  signOut?: boolean;
  compact?: boolean;
  reconnect?: boolean;
};

export function AuthButton({ signOut = false, compact = false, reconnect = false, ...buttonProps }: AuthButtonProps) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function act() {
    setPending(true);
    setFailed(false);
    try {
      if (signOut) {
        const { error } = await authClient.signOut();
        if (error) throw new Error();
        window.location.assign('/');
      } else {
        const { error } = await authClient.signIn.social({
          provider: 'github',
          callbackURL: '/dashboard',
        });
        if (error) throw new Error();
      }
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        onClick={act}
        disabled={pending}
        aria-busy={pending}
        aria-label={compact && !signOut ? 'Sign in with GitHub' : undefined}
        {...buttonProps}
      >
        {pending && <LoaderCircle size={16} aria-hidden="true" className="motion-safe:animate-spin" />}
        {!pending && !signOut && !compact && <GitBranch size={17} aria-hidden="true" />}
        {signOut ? 'Sign out' : reconnect ? 'Reconnect GitHub' : compact ? 'Sign in' : 'Continue with GitHub'}
        {/* {!pending && !signOut && <ArrowUpRight size={16} aria-hidden="true" />} */}
      </Button>
      {failed && <p role="alert" className="mt-2 text-sm text-red-700">Unable to {signOut ? 'sign out' : 'sign in'}. Try again.</p>}
    </>
  );
}
