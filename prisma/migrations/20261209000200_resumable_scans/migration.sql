ALTER TABLE "Scan"
  ADD COLUMN "githubNodeId" TEXT,
  ADD COLUMN "githubCursor" TEXT,
  ADD COLUMN "dispatchPending" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "nextAttemptAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Scan_one_active_per_user" ON "Scan" ("userId")
  WHERE "status" IN ('QUEUED', 'RUNNING');

CREATE TABLE "ScanRepository" (
  "scanId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "detail" JSONB NOT NULL,
  CONSTRAINT "ScanRepository_pkey" PRIMARY KEY ("scanId", "name"),
  CONSTRAINT "ScanRepository_scanId_fkey" FOREIGN KEY ("scanId")
    REFERENCES "Scan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
