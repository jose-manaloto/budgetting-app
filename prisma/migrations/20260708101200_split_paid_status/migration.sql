-- AlterTable
ALTER TABLE "TransactionSplit" ADD COLUMN "isPaid" BOOLEAN NOT NULL DEFAULT false;

-- Copy transaction-level paid status onto each split.
UPDATE "TransactionSplit" AS ts
SET "isPaid" = t."isPaid"
FROM "Transaction" AS t
WHERE ts."transactionId" = t.id;

-- DropIndex
DROP INDEX "Transaction_isPaid_idx";

-- AlterTable
ALTER TABLE "Transaction" DROP COLUMN "isPaid";

-- CreateIndex
CREATE INDEX "TransactionSplit_isPaid_idx" ON "TransactionSplit"("isPaid");
