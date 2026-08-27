import { User } from '@prisma/client';
import prisma from '../db/prisma';
import { extrairGasto } from './llm';
import { encontrarBancoPorNome } from './banks';

export async function registrarGasto(user: User, texto: string): Promise<string> {
  const dados = await extrairGasto(texto);

  const banco = await encontrarBancoPorNome(dados.banco);
  if (!banco) {
    const bancosDoUsuario = await prisma.bankUser.findMany({ where: { userId: user.id }, include: { bank: true } });
    const nomes = bancosDoUsuario.map((bu) => bu.bank.name).join(', ') || 'nenhum cartão cadastrado ainda';
    return `Não encontrei o banco "${dados.banco}" entre os seus cadastrados (${nomes}). Descreve de novo mencionando um desses.`;
  }

  const responsavel = await prisma.responsible.findFirst({
    where: { userId: user.id, name: { equals: dados.responsavel, mode: 'insensitive' } },
  });
  if (!responsavel) {
    const responsaveis = await prisma.responsible.findMany({ where: { userId: user.id } });
    const nomes = responsaveis.map((r) => r.name).join(', ') || 'nenhum responsável cadastrado ainda';
    return `Não encontrei "${dados.responsavel}" entre os responsáveis cadastrados (${nomes}). Descreve de novo mencionando um desses nomes.`;
  }

  await prisma.expense.create({
    data: {
      description: dados.descricao,
      amount: dados.valor,
      isInstallment: dados.parcelado,
      installmentCount: dados.numeroParcelas,
      bankId: banco.id,
      responsibleId: responsavel.id,
      originalMessage: texto,
    },
  });

  return `✅ Gasto registrado: ${dados.descricao} - R$${dados.valor.toFixed(2)} (${banco.name}, ${responsavel.name})`;
}
