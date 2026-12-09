CREATE TABLE "Listing" (
  "id" TEXT NOT NULL,
  "stableKey" TEXT NOT NULL,
  "providerJobId" TEXT,
  "title" TEXT NOT NULL,
  "company" TEXT NOT NULL,
  "location" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "applyUrl" TEXT,
  "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Search" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "location" TEXT NOT NULL,
  "lastRefreshedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "retryAfter" TIMESTAMP(3),
  "refreshToken" TEXT,
  "leaseExpiresAt" TIMESTAMP(3),
  CONSTRAINT "Search_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SearchListing" (
  "searchId" TEXT NOT NULL,
  "listingId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  CONSTRAINT "SearchListing_pkey" PRIMARY KEY ("searchId", "listingId"),
  CONSTRAINT "SearchListing_searchId_fkey" FOREIGN KEY ("searchId") REFERENCES "Search" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SearchListing_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "SerpApiUsage" (
  "month" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "SerpApiUsage_pkey" PRIMARY KEY ("month"),
  CONSTRAINT "SerpApiUsage_nonnegative" CHECK ("count" >= 0)
);

CREATE UNIQUE INDEX "Listing_stableKey_key" ON "Listing" ("stableKey");
CREATE INDEX "Listing_lastSeenAt_idx" ON "Listing" ("lastSeenAt");
CREATE UNIQUE INDEX "Search_key_key" ON "Search" ("key");
CREATE UNIQUE INDEX "SearchListing_searchId_position_key" ON "SearchListing" ("searchId", "position");
CREATE INDEX "SearchListing_listingId_idx" ON "SearchListing" ("listingId");
