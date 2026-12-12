-- Phase 2 / Task H: Customer Receipt Management (customerNote, attemptCount, lastEditedAt)
ALTER TABLE "PurchaseReceipt" ADD COLUMN IF NOT EXISTS "customerNote" TEXT;
ALTER TABLE "PurchaseReceipt" ADD COLUMN IF NOT EXISTS "attemptCount" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PurchaseReceipt" ADD COLUMN IF NOT EXISTS "lastEditedAt" TIMESTAMP(3);
