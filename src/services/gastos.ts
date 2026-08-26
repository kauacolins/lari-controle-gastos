import prisma from '../db/prisma';
import { DadosGastoExtraido } from '../types/gasto';

export async function salvarGasto(dados: DadosGastoExtraido, mensagemOriginal: string) {
  return prisma.gasto.create({
    data: {
      descricao: dados.descricao,
      valor: dados.valor,
      parcelado: dados.parcelado,
      numeroParcelas: dados.numeroParcelas,
      responsavel: dados.responsavel,
      banco: dados.banco,
      mensagemOriginal,
    },
  });
}