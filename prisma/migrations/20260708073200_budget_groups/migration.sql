-- CreateTable
CREATE TABLE "BudgetGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BudgetGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BudgetGroupMember" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BudgetGroupMember_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN "groupId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "BudgetGroupMember_groupId_userId_key" ON "BudgetGroupMember"("groupId", "userId");

-- Backfill a default group when users exist. Existing transactions and users move into it.
DO $$
DECLARE
    owner_id TEXT;
BEGIN
    SELECT "id"
    INTO owner_id
    FROM "User"
    ORDER BY CASE WHEN "role" = 'SUPERUSER' THEN 0 ELSE 1 END, "createdAt" ASC
    LIMIT 1;

    IF owner_id IS NOT NULL THEN
        INSERT INTO "BudgetGroup" ("id", "name", "createdByUserId", "createdAt", "updatedAt")
        VALUES ('default-budget-group', 'Default Budget', owner_id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT ("id") DO NOTHING;

        INSERT INTO "BudgetGroupMember" ("id", "groupId", "userId", "role", "createdAt", "updatedAt")
        SELECT 'default-member-' || "id", 'default-budget-group', "id", "role", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        FROM "User"
        ON CONFLICT ("groupId", "userId") DO NOTHING;

        UPDATE "Transaction"
        SET "groupId" = 'default-budget-group'
        WHERE "groupId" IS NULL;
    END IF;
END $$;

-- Existing rows are now backfilled; future rows must provide a group.
ALTER TABLE "Transaction" ALTER COLUMN "groupId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "BudgetGroup_createdByUserId_idx" ON "BudgetGroup"("createdByUserId");

-- CreateIndex
CREATE INDEX "BudgetGroupMember_userId_idx" ON "BudgetGroupMember"("userId");

-- CreateIndex
CREATE INDEX "Transaction_groupId_idx" ON "Transaction"("groupId");

-- AddForeignKey
ALTER TABLE "BudgetGroup" ADD CONSTRAINT "BudgetGroup_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetGroupMember" ADD CONSTRAINT "BudgetGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "BudgetGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetGroupMember" ADD CONSTRAINT "BudgetGroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "BudgetGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
