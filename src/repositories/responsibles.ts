import prisma from '../db/prisma';

export async function encontrarResponsavelPorNome(userId: string, nome: string) {
  return prisma.responsible.findFirst({
    where: { userId, name: { equals: nome.trim(), mode: 'insensitive' } },
  });
}

export async function encontrarOuCriarResponsavel(userId: string, nome: string) {
  const existente = await encontrarResponsavelPorNome(userId, nome);
  if (existente) return existente;
  return prisma.responsible.create({ data: { userId, name: nome.trim() } });
}

export async function listarResponsaveis(userId: string) {
  return prisma.responsible.findMany({ where: { userId } });
}
