/*
  Warnings:

  - You are about to drop the column `closing_date` on the `Bank` table. All the data in the column will be lost.
  - You are about to drop the column `payment_due_date` on the `Bank` table. All the data in the column will be lost.
  - Added the required column `closing_date` to the `bank_users` table without a default value. This is not possible if the table is not empty.
  - Added the required column `payment_due_date` to the `bank_users` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Bank" DROP COLUMN "closing_date",
DROP COLUMN "payment_due_date";

-- AlterTable
ALTER TABLE "bank_users" ADD COLUMN     "closing_date" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "payment_due_date" TIMESTAMP(3) NOT NULL;
