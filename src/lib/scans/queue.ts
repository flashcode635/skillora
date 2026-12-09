import { send } from '@vercel/queue';
import { getDatabase } from '../db';

export const activeStatuses = ['QUEUED', 'RUNNING'] as const;
export const scanTopic = 'scan';

export type ScanMessage = { scanId: string; step: number };

export function usesLocalScanDelivery() {
  return process.env.NODE_ENV === 'development' && !process.env.VERCEL && !process.env.VERCEL_OIDC_TOKEN;
}

export async function dispatchScan(scanId: string) {
  if (usesLocalScanDelivery()) return;
  const database = getDatabase();
  const scan = await database.scan.findFirst({
    where: { id: scanId, status: { in: [...activeStatuses] }, dispatchPending: true },
    select: { cursor: true },
  });
  if (!scan) return;

  const message: ScanMessage = { scanId, step: scan.cursor };
  await send(scanTopic, message, {
    idempotencyKey: `scan-${scanId}-${scan.cursor}`,
    retentionSeconds: 48 * 60 * 60,
  });
  await database.scan.updateMany({
    where: { id: scanId, cursor: scan.cursor, dispatchPending: true },
    data: { dispatchPending: false },
  });
}
