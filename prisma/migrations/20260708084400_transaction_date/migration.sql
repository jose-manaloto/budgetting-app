-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN "transactionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Backfill existing transactions to use their creation timestamp as the transaction date.
UPDATE "Transaction" SET "transactionDate" = "createdAt";

-- CreateIndex
CREATE INDEX "Transaction_transactionDate_idx" ON "Transaction"("transactionDate");
