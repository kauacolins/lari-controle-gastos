import prisma from '../db/prisma';

export async function encontrarBancoPorNome(nome: string) {
  return prisma.bank.findFirst({ where: { name: { equals: nome.trim(), mode: 'insensitive' } } });
}

export async function encontrarOuCriarBanco(nome: string) {
  const existente = await encontrarBancoPorNome(nome);
  if (existente) return existente;
  return prisma.bank.create({ data: { name: nome.trim() } });
}
