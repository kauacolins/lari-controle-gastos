import prisma from '../db/prisma';
import { OnboardingData } from '../types/onboarding';
import { ConversationState, startConversation, updateConversation, clearConversation } from './conversationState';
import { encontrarOuCriarBanco } from './banks';
import { parseSimNao, parseDiaDoMes, parseValor, diaParaData } from './textoUtils';

export async function iniciarOnboarding(chatId: string): Promise<string> {
  await startConversation(chatId, 'ASK_NAME', {});
  return 'Olá! Vamos configurar seu cadastro. Qual é o seu nome?';
}

export async function continuarOnboarding(
  chatId: string,
  state: ConversationState,
  texto: string
): Promise<string> {
  switch (state.step) {
    case 'ASK_NAME':
      return handleAskName(chatId, texto);
    case 'ASK_BANK':
      return handleAskBank(chatId, state.data, texto);
    case 'ASK_CLOSING_DATE':
      return handleAskClosingDate(chatId, state.data, texto);
    case 'ASK_DUE_DATE':
      return handleAskDueDate(chatId, state.data, texto);
    case 'ASK_LIMIT_CHOICE':
      return handleAskLimitChoice(chatId, state.data, texto);
    case 'ASK_LIMIT_VALUE':
      return handleAskLimitValue(chatId, state.data, texto);
    case 'ASK_RESPONSIBLES':
      return handleAskResponsibles(chatId, state.data, texto);
    case 'ASK_RESPONSIBLE_LIMITS':
      return handleAskResponsibleLimits(chatId, state.data, texto);
  }
}

async function handleAskName(chatId: string, texto: string): Promise<string> {
  const nome = texto.trim();
  if (!nome) return 'Não entendi. Qual é o seu nome?';

  await prisma.user.create({ data: { name: nome, telegramChatId: chatId } });

  const bancos = await prisma.bank.findMany({ orderBy: { name: 'asc' } });
  const listaBancos = bancos.length ? `\nJá temos cadastrados: ${bancos.map((b) => b.name).join(', ')}.` : '';

  await updateConversation(chatId, 'ASK_BANK', {});
  return `Prazer, ${nome}! Qual banco/cartão você usa?${listaBancos}`;
}

async function handleAskBank(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const nomeBanco = texto.trim();
  if (!nomeBanco) return 'Qual banco/cartão você usa?';

  const user = await prisma.user.findUniqueOrThrow({ where: { telegramChatId: chatId } });
  const banco = await encontrarOuCriarBanco(nomeBanco);

  const existente = await prisma.bankUser.findUnique({
    where: { bankId_userId: { bankId: banco.id, userId: user.id } },
  });
  if (existente) {
    return `Você já cadastrou o ${banco.name}. Se for outro cartão, me diga o nome.`;
  }

  await updateConversation(chatId, 'ASK_CLOSING_DATE', { bankId: banco.id, bankName: banco.name });
  return `Qual o dia de fechamento da fatura do ${banco.name}? (ex: 10)`;
}

async function handleAskClosingDate(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const dia = parseDiaDoMes(texto);
  if (dia === null) return 'Não entendi. Me diga um número de 1 a 31 pro dia de fechamento.';

  await updateConversation(chatId, 'ASK_DUE_DATE', { ...data, closingDay: dia });
  return 'E o dia de vencimento da fatura?';
}

async function handleAskDueDate(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const dia = parseDiaDoMes(texto);
  if (dia === null) return 'Não entendi. Me diga um número de 1 a 31 pro dia de vencimento.';

  const user = await prisma.user.findUniqueOrThrow({ where: { telegramChatId: chatId } });
  const bankUser = await prisma.bankUser.create({
    data: {
      bankId: data.bankId!,
      userId: user.id,
      closingDate: diaParaData(data.closingDay!),
      paymentDueDate: diaParaData(dia),
    },
  });

  await updateConversation(chatId, 'ASK_LIMIT_CHOICE', { ...data, bankUserId: bankUser.id });
  return `Fechamento dia ${data.closingDay} e vencimento dia ${dia} registrados para o ${data.bankName}. Quer definir um limite de gasto para esse cartão? (sim/não)`;
}

async function handleAskLimitChoice(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const resposta = parseSimNao(texto);
  if (resposta === null) return 'Responda "sim" ou "não": quer definir um limite de gasto para esse cartão?';

  if (resposta) {
    await updateConversation(chatId, 'ASK_LIMIT_VALUE', data);
    return 'Qual o valor do limite? (ex: 3000)';
  }

  return avancarParaResponsaveis(chatId, data);
}

async function handleAskLimitValue(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const valor = parseValor(texto);
  if (valor === null) return 'Não entendi o valor. Me diga só o número, ex: 3000 ou 3000,50.';

  const creditLimit = await prisma.creditLimit.create({ data: { bankUserId: data.bankUserId!, limit: valor } });
  return avancarParaResponsaveis(
    chatId,
    { ...data, creditLimitId: creditLimit.id },
    `Limite de R$${valor.toFixed(2)} definido para o ${data.bankName}.`
  );
}

async function avancarParaResponsaveis(chatId: string, data: OnboardingData, prefixo?: string): Promise<string> {
  await updateConversation(chatId, 'ASK_RESPONSIBLES', { ...data, responsibles: [] });
  const msg = 'Agora me diga os nomes das pessoas que usam esse cartão, um de cada vez. Quando terminar, responda "pronto".';
  return prefixo ? `${prefixo}\n${msg}` : msg;
}

async function handleAskResponsibles(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const t = texto.trim();
  const responsibles = data.responsibles ?? [];

  if (['pronto', 'terminar', 'concluir'].includes(t.toLowerCase())) {
    if (responsibles.length === 0) {
      return 'Preciso de pelo menos uma pessoa. Quem usa esse cartão?';
    }

    if (data.creditLimitId) {
      await updateConversation(chatId, 'ASK_RESPONSIBLE_LIMITS', data);
      return `Responsáveis cadastrados: ${responsibles.map((r) => r.name).join(', ')}.\nQuer definir um limite individual pra alguém? Responda com "nome valor" (ex: "Maria 500") ou "pronto" pra finalizar o cadastro.`;
    }

    await clearConversation(chatId);
    return `Responsáveis cadastrados: ${responsibles.map((r) => r.name).join(', ')}.\n✅ Cadastro concluído! Pode começar a registrar seus gastos.`;
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { telegramChatId: chatId } });
  const existente = await prisma.responsible.findFirst({
    where: { userId: user.id, name: { equals: t, mode: 'insensitive' } },
  });
  const responsavel = existente ?? (await prisma.responsible.create({ data: { userId: user.id, name: t } }));

  const jaAdicionado = responsibles.some((r) => r.id === responsavel.id);
  const novaLista = jaAdicionado ? responsibles : [...responsibles, { id: responsavel.id, name: responsavel.name }];

  await updateConversation(chatId, 'ASK_RESPONSIBLES', { ...data, responsibles: novaLista });
  return `${responsavel.name} adicionado(a). Mais alguém? Se não, responda "pronto".`;
}

async function handleAskResponsibleLimits(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const t = texto.trim();
  const responsibles = data.responsibles ?? [];

  if (['pronto', 'terminar', 'concluir', 'não', 'nao'].includes(t.toLowerCase())) {
    await clearConversation(chatId);
    return '✅ Cadastro concluído! Pode começar a registrar seus gastos.';
  }

  const partes = t.split(' ');
  const valorTexto = partes[partes.length - 1];
  const nomeTexto = partes.slice(0, -1).join(' ');
  const valor = parseValor(valorTexto);

  if (!nomeTexto || valor === null) {
    return 'Não entendi. Responda com "nome valor" (ex: "Maria 500") ou "pronto" pra finalizar.';
  }

  const responsavel = responsibles.find((r) => r.name.toLowerCase() === nomeTexto.toLowerCase());
  if (!responsavel) {
    return `Não encontrei "${nomeTexto}" entre os responsáveis cadastrados (${responsibles.map((r) => r.name).join(', ')}). Tenta de novo.`;
  }

  await prisma.responsibleLimit.upsert({
    where: { responsibleId_creditLimitId: { responsibleId: responsavel.id, creditLimitId: data.creditLimitId! } },
    create: { responsibleId: responsavel.id, creditLimitId: data.creditLimitId!, limit: valor },
    update: { limit: valor },
  });

  return `Limite de R$${valor.toFixed(2)} definido para ${responsavel.name}. Mais alguém? Se não, responda "pronto".`;
}
