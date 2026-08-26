-- CreateTable
CREATE TABLE "gastos" (
    "id" SERIAL NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "parcelado" BOOLEAN NOT NULL DEFAULT false,
    "numero_parcelas" INTEGER,
    "responsavel" TEXT NOT NULL,
    "banco" TEXT NOT NULL,
    "mensagem_original" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gastos_pkey" PRIMARY KEY ("id")
);
