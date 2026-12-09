import { handleCallback } from '@vercel/queue';
import type { ScanMessage } from '@/lib/scans/queue';
import { processScan, RetryScan } from '@/lib/scans/worker';

export const maxDuration = 120;

export const POST = handleCallback<ScanMessage>(processScan, {
  visibilityTimeoutSeconds: 150,
  retry(error) {
    if (error instanceof RetryScan) return { afterSeconds: error.afterSeconds };
  },
});
