-- AlterTable
ALTER TABLE "User" ADD COLUMN     "telegram_chat_id" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "conversation_states" (
    "id" TEXT NOT NULL,
    "chat_id" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversation_states_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "conversation_states_chat_id_key" ON "conversation_states"("chat_id");

-- CreateIndex
CREATE UNIQUE INDEX "User_telegram_chat_id_key" ON "User"("telegram_chat_id");

