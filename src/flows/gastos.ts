import { User } from '@prisma/client';
import prisma from '../db/prisma';
import { extrairGasto } from '../integrations/llm';
import { encontrarBancoPorNome } from '../repositories/banks';
import { encontrarResponsavelPorNome, listarResponsaveis } from '../repositories/responsibles';

export async function registrarGasto(user: User, texto: string): Promise<string> {
  const dados = await extrairGasto(texto);

  const banco = await encontrarBancoPorNome(dados.banco);
  if (!banco) {
    const bancosDoUsuario = await prisma.bankUser.findMany({ where: { userId: user.id }, include: { bank: true } });
    const nomes = bancosDoUsuario.map((bu) => bu.bank.name).join(', ') || 'nenhum cartão cadastrado ainda';
    return `Não encontrei o banco "${dados.banco}" entre os seus cadastrados (${nomes}). Descreve de novo mencionando um desses.`;
  }

  const responsavel = await encontrarResponsavelPorNome(user.id, dados.responsavel);
  if (!responsavel) {
    const responsaveis = await listarResponsaveis(user.id);
    const nomes = responsaveis.map((r) => r.name).join(', ') || 'nenhum responsável cadastrado ainda';
    return `Não encontrei "${dados.responsavel}" entre os responsáveis cadastrados (${nomes}). Descreve de novo mencionando um desses nomes.`;
  }

  await prisma.expense.create({
    data: {
      description: dados.descricao,
      amount: dados.valor,
      isInstallment: dados.parcelado,
      installmentCount: dados.numeroParcelas,
      isSignature: dados.assinatura,
      bankId: banco.id,
      responsibleId: responsavel.id,
      originalMessage: texto,
    },
  });

  if (dados.assinatura) {
    return `✅ Assinatura registrada: ${dados.descricao} - R$${dados.valor.toFixed(2)} (${banco.name}, ${responsavel.name})`;
  }

  return `✅ Gasto registrado: ${dados.descricao} - R$${dados.valor.toFixed(2)} (${banco.name}, ${responsavel.name})`;
}
