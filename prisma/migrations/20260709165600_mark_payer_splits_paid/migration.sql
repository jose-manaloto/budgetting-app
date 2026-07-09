-- Mark the payer's split as paid for existing transactions.
UPDATE "TransactionSplit" AS ts
SET "isPaid" = true
FROM "Transaction" AS t
WHERE ts."transactionId" = t.id
  AND ts."userId" = t."paidByUserId";
