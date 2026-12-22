-- CreateTable
CREATE TABLE "IngestToken" (
    "id" SERIAL NOT NULL,
    "profileId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "IngestToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankSource" (
    "id" SERIAL NOT NULL,
    "profileId" INTEGER NOT NULL,
    "bank" TEXT NOT NULL,
    "last4" TEXT NOT NULL DEFAULT '',
    "accountId" INTEGER,
    "creditCardId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportedTransaction" (
    "id" SERIAL NOT NULL,
    "profileId" INTEGER NOT NULL,
    "bank" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "counterparty" TEXT NOT NULL,
    "merchantKey" TEXT NOT NULL,
    "last4" TEXT NOT NULL DEFAULT '',
    "destLast4" TEXT,
    "reference" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT,
    "suggestedExpenseId" INTEGER,
    "categoryId" INTEGER,
    "expenseId" INTEGER,
    "incomeId" INTEGER,
    "transferId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportedTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IngestToken_tokenHash_key" ON "IngestToken"("tokenHash");

-- CreateIndex
CREATE INDEX "IngestToken_profileId_idx" ON "IngestToken"("profileId");

-- CreateIndex
CREATE INDEX "BankSource_accountId_idx" ON "BankSource"("accountId");

-- CreateIndex
CREATE INDEX "BankSource_creditCardId_idx" ON "BankSource"("creditCardId");

-- CreateIndex
CREATE UNIQUE INDEX "BankSource_profileId_bank_last4_key" ON "BankSource"("profileId", "bank", "last4");

-- CreateIndex
CREATE INDEX "ImportedTransaction_profileId_status_idx" ON "ImportedTransaction"("profileId", "status");

-- CreateIndex
CREATE INDEX "ImportedTransaction_profileId_merchantKey_idx" ON "ImportedTransaction"("profileId", "merchantKey");

-- CreateIndex
CREATE INDEX "ImportedTransaction_expenseId_idx" ON "ImportedTransaction"("expenseId");

-- CreateIndex
CREATE INDEX "ImportedTransaction_incomeId_idx" ON "ImportedTransaction"("incomeId");

-- CreateIndex
CREATE INDEX "ImportedTransaction_transferId_idx" ON "ImportedTransaction"("transferId");

-- CreateIndex
CREATE UNIQUE INDEX "ImportedTransaction_profileId_externalId_key" ON "ImportedTransaction"("profileId", "externalId");

-- AddForeignKey
ALTER TABLE "IngestToken" ADD CONSTRAINT "IngestToken_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankSource" ADD CONSTRAINT "BankSource_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankSource" ADD CONSTRAINT "BankSource_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankSource" ADD CONSTRAINT "BankSource_creditCardId_fkey" FOREIGN KEY ("creditCardId") REFERENCES "CreditCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportedTransaction" ADD CONSTRAINT "ImportedTransaction_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportedTransaction" ADD CONSTRAINT "ImportedTransaction_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportedTransaction" ADD CONSTRAINT "ImportedTransaction_incomeId_fkey" FOREIGN KEY ("incomeId") REFERENCES "AdditionalIncome"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportedTransaction" ADD CONSTRAINT "ImportedTransaction_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "Transfer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

