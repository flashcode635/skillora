'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { scanMessages } from '@/lib/workspace/scan-messages';

type ScanStatus = {
  status: 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';
  doneRepos: number;
  totalRepos: number | null;
  errorCode: string | null;
  nextAttemptAt: string | null;
  dispatchPending: boolean;
  localDelivery: boolean;
};

export function ScanControls({ initialScanId }: { initialScanId: string | null }) {
  const router = useRouter();
  const [scanId, setScanId] = useState(initialScanId);
  const [scan, setScan] = useState<ScanStatus | null>(null);
  const [pending, setPending] = useState(false);
  const [pollFailed, setPollFailed] = useState(false);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [dispatchWarning, setDispatchWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!scanId) return;
    const controller = new AbortController();
    const endpoint = `/api/scan/${encodeURIComponent(scanId)}`;
    let timer: ReturnType<typeof setTimeout>;
    let nextDispatch = 0;
    let dispatching = false;

    async function dispatch() {
      dispatching = true;
      try {
        const response = await fetch(endpoint, { method: 'POST', signal: controller.signal });
        if (!controller.signal.aborted) {
          setDispatchWarning(response.ok ? null : 'The scan worker is temporarily unavailable. We’ll try again.');
        }
      } catch {
        if (!controller.signal.aborted) setDispatchWarning('Could not reach the scan worker. We’ll try again.');
      } finally {
        dispatching = false;
      }
    }

    async function poll() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: 'no-store' });
        if (response.status === 401 || response.status === 404) {
          setPollFailed(true);
          setNotice('This scan is no longer available. Refresh its status or return to your dashboard.');
          return;
        }
        if (!response.ok) throw new Error('Could not load scan');
        const current = await response.json() as ScanStatus;
        if (controller.signal.aborted) return;

        setScan(current);
        setPollFailed(false);
        setNotice(null);
        if (current.status === 'DONE' || current.status === 'FAILED') {
          setDispatchWarning(null);
          if (scanId !== initialScanId) router.refresh();
          return;
        }
        const retryDue = !current.nextAttemptAt || Date.parse(current.nextAttemptAt) <= Date.now();
        if ((current.dispatchPending || current.localDelivery) && retryDue && !dispatching && Date.now() >= nextDispatch) {
          nextDispatch = Date.now() + (current.localDelivery ? 1800 : 15_000);
          void dispatch();
        }
      } catch {
        if (controller.signal.aborted) return;
        setNotice('Progress is temporarily unavailable. Trying again.');
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 2000);
    }

    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [initialScanId, pollAttempt, router, scanId]);

  async function start() {
    setPending(true);
    setNotice(null);
    try {
      const response = await fetch('/api/scan', { method: 'POST' });
      const result = await response.json() as { scanId?: string; retryAfterSeconds?: number; error?: string };
      if (result.scanId && (response.ok || result.error === 'SCAN_ACTIVE')) {
        setScan(null);
        setPollFailed(false);
        setScanId(result.scanId);
        setPollAttempt(value => value + 1);
        return;
      }
      if (result.error === 'COOLDOWN' && result.retryAfterSeconds) {
        setNotice(`You can scan again in about ${Math.ceil(result.retryAfterSeconds / 60)} min.`);
      } else if (result.error === 'GITHUB_RECONNECT') {
        setNotice('Reconnect GitHub from your dashboard before starting another scan.');
      } else {
        setNotice('Unable to start the scan. Try again.');
      }
    } catch {
      setNotice('Unable to start the scan. Try again.');
    } finally {
      setPending(false);
    }
  }

  const running = scanId && (!scan || scan.status === 'QUEUED' || scan.status === 'RUNNING');
  const message = scan?.errorCode ? scanMessages[scan.errorCode] : null;

  return (
    <div className="grid gap-2.5" aria-live="polite">
      {running && !pollFailed && (
        <div className="grid gap-2.5 [&_progress]:w-[min(100%,340px)] [&_progress]:accent-primary">
          <p>{scan?.status === 'RUNNING' ? `${scan.doneRepos} repositories scanned` : 'Waiting for the scan to start.'}</p>
          <progress aria-label="GitHub repository scan progress" />
          {scan?.localDelivery && <p>Keep this page open to complete the local scan. You can return here to resume it.</p>}
        </div>
      )}
      {scan?.status === 'DONE' && (
        <p>Scan complete. {scan.doneRepos} {scan.doneRepos === 1 ? 'repository' : 'repositories'} scanned.</p>
      )}
      {message && <p>{message}</p>}
      {scan?.nextAttemptAt && scan.status === 'RUNNING' && (
        <p>Next attempt around {new Date(scan.nextAttemptAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.</p>
      )}
      {notice && <p role="status">{notice}</p>}
      {dispatchWarning && <p role="status">{dispatchWarning}</p>}
      <div className="workspace-actions">
        {(!scanId || scan?.status === 'FAILED' || scan?.status === 'DONE') && (
          <Button type="button" onClick={start} disabled={pending} aria-busy={pending}>
            {pending ? 'Starting…' : scan?.status === 'FAILED' ? 'Retry scan' : scan?.status === 'DONE' ? 'Scan again' : 'Start scan'}
          </Button>
        )}
        {scan?.status === 'DONE' && !scan.errorCode && (
          <Button asChild variant="outline"><Link href="/dashboard/skills">View skill evidence</Link></Button>
        )}
        {pollFailed && (
          <Button type="button" variant="outline" onClick={() => setPollAttempt(value => value + 1)}>Refresh scan status</Button>
        )}
      </div>
    </div>
  );
}
