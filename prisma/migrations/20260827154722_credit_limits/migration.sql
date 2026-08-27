/*
  Warnings:

  - You are about to drop the column `responsible` on the `expenses` table. All the data in the column will be lost.
  - Added the required column `responsibleId` to the `expenses` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "expenses" DROP COLUMN "responsible",
ADD COLUMN     "responsibleId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "credit_limits" (
    "id" TEXT NOT NULL,
    "limit" DOUBLE PRECISION NOT NULL,
    "bank_user_id" TEXT NOT NULL,

    CONSTRAINT "credit_limits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "responsible_limits" (
    "id" TEXT NOT NULL,
    "limit" DOUBLE PRECISION NOT NULL,
    "responsible_id" TEXT NOT NULL,
    "credit_limit_id" TEXT NOT NULL,

    CONSTRAINT "responsible_limits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "credit_limits_bank_user_id_key" ON "credit_limits"("bank_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "responsible_limits_responsible_id_credit_limit_id_key" ON "responsible_limits"("responsible_id", "credit_limit_id");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "Responsible"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_limits" ADD CONSTRAINT "credit_limits_bank_user_id_fkey" FOREIGN KEY ("bank_user_id") REFERENCES "bank_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsible_limits" ADD CONSTRAINT "responsible_limits_responsible_id_fkey" FOREIGN KEY ("responsible_id") REFERENCES "Responsible"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsible_limits" ADD CONSTRAINT "responsible_limits_credit_limit_id_fkey" FOREIGN KEY ("credit_limit_id") REFERENCES "credit_limits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
