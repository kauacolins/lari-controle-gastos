import prisma from '../db/prisma';
import { OnboardingData, OnboardingMode } from '../types/onboarding';
import {
  ConversationState,
  startConversation,
  updateConversation,
  clearConversation,
} from '../repositories/conversationState';
import { encontrarOuCriarBanco } from '../repositories/banks';
import { encontrarOuCriarResponsavel, listarResponsaveis } from '../repositories/responsibles';
import { parseSimNao, parseDiaDoMes, parseValor, diaParaData } from '../utils/texto';

export async function iniciarOnboarding(chatId: string): Promise<string> {
  await startConversation(chatId, 'ASK_NAME', { mode: 'CADASTRO' });
  return 'Olá! Vamos configurar seu cadastro. Qual é o seu nome?';
}

export async function continuarOnboarding(
  chatId: string,
  state: ConversationState,
  texto: string
): Promise<string> {
  switch (state.step) {
    case 'ASK_NAME':
      return handleAskName(chatId, state.data, texto);
    case 'ASK_BANK':
      return handleAskBank(chatId, state.data, texto);
    case 'SELECT_BANK':
      return handleSelectBank(chatId, state.data, texto);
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

// --- Comandos (usuário já cadastrado reabrindo uma etapa específica) ---

const COMANDOS: Record<string, (chatId: string) => Promise<string>> = {
  '/cartao': iniciarNovoCartao,
  '/limite': iniciarNovoLimite,
  '/responsavel': iniciarResponsaveis,
  '/perfil': iniciarEdicaoPerfil,
};

export async function processarComando(
  chatId: string,
  texto: string,
  interrompendoFluxo = false
): Promise<string> {
  const comando = texto.trim().toLowerCase().split(/\s+/)[0];
  const handler = COMANDOS[comando];
  if (!handler) {
    return `Não conheço esse comando. Comandos disponíveis: ${Object.keys(COMANDOS).join(', ')}.`;
  }

  const resposta = await handler(chatId);
  return interrompendoFluxo ? `↩️ Cancelei a etapa anterior.\n${resposta}` : resposta;
}

export async function iniciarNovoCartao(chatId: string): Promise<string> {
  const bancos = await prisma.bank.findMany({ orderBy: { name: 'asc' } });
  const listaBancos = bancos.length ? `\nJá temos cadastrados: ${bancos.map((b) => b.name).join(', ')}.` : '';

  await startConversation(chatId, 'ASK_BANK', { mode: 'NOVO_CARTAO' });
  return `Qual o nome do novo banco/cartão?${listaBancos}`;
}

export async function iniciarNovoLimite(chatId: string): Promise<string> {
  const cartoes = await cartoesDoUsuario(chatId);
  if (cartoes.length === 0) {
    return 'Você ainda não tem nenhum cartão cadastrado. Use /cartao primeiro.';
  }

  await startConversation(chatId, 'SELECT_BANK', { mode: 'NOVO_LIMITE' });
  return `Qual cartão você quer redefinir o limite? (${cartoes.map((c) => c.bank.name).join(', ')})`;
}

export async function iniciarResponsaveis(chatId: string): Promise<string> {
  await startConversation(chatId, 'ASK_RESPONSIBLES', { mode: 'RESPONSAVEIS', responsibles: [] });
  return 'Me diga os nomes das pessoas que você quer adicionar, um de cada vez. Quando terminar, responda "pronto".';
}

export async function iniciarEdicaoPerfil(chatId: string): Promise<string> {
  const cartoes = await cartoesDoUsuario(chatId);
  if (cartoes.length === 0) {
    return 'Você ainda não tem nenhum cartão cadastrado. Use /cartao primeiro.';
  }

  await startConversation(chatId, 'SELECT_BANK', { mode: 'PERFIL' });
  return `De qual cartão você quer atualizar o fechamento/vencimento? (${cartoes.map((c) => c.bank.name).join(', ')})`;
}

async function cartoesDoUsuario(chatId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { telegramChatId: chatId } });
  return prisma.bankUser.findMany({ where: { userId: user.id }, include: { bank: true } });
}

function mensagemFinal(mode?: OnboardingMode): string {
  switch (mode) {
    case 'NOVO_CARTAO':
      return '✅ Cartão adicionado!';
    case 'RESPONSAVEIS':
      return '✅ Responsáveis atualizados.';
    case 'NOVO_LIMITE':
      return '✅ Limite atualizado!';
    default:
      return '✅ Cadastro concluído! Pode começar a registrar seus gastos.';
  }
}

// --- Etapas ---

async function handleAskName(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const nome = texto.trim();
  if (!nome) return 'Não entendi. Qual é o seu nome?';

  await prisma.user.create({ data: { name: nome, telegramChatId: chatId } });

  const bancos = await prisma.bank.findMany({ orderBy: { name: 'asc' } });
  const listaBancos = bancos.length ? `\nJá temos cadastrados: ${bancos.map((b) => b.name).join(', ')}.` : '';

  await updateConversation(chatId, 'ASK_BANK', { mode: data.mode });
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

  await updateConversation(chatId, 'ASK_CLOSING_DATE', { ...data, bankId: banco.id, bankName: banco.name });
  return `Qual o dia de fechamento da fatura do ${banco.name}? (ex: 10)`;
}

async function handleSelectBank(chatId: string, data: OnboardingData, texto: string): Promise<string> {
  const nome = texto.trim();
  const cartoes = await cartoesDoUsuario(chatId);
  const escolhido = cartoes.find((c) => c.bank.name.toLowerCase() === nome.toLowerCase());

  if (!escolhido) {
    const nomes = cartoes.map((c) => c.bank.name).join(', ') || 'nenhum cartão cadastrado ainda';
    return `Não encontrei "${nome}" entre seus cartões (${nomes}). Qual deles?`;
  }

  const novaData: OnboardingData = {
    ...data,
    bankUserId: escolhido.id,
    bankId: escolhido.bankId,
    bankName: escolhido.bank.name,
  };

  if (data.mode === 'NOVO_LIMITE') {
    await updateConversation(chatId, 'ASK_LIMIT_VALUE', novaData);
    return `Qual o novo valor do limite para o ${escolhido.bank.name}?`;
  }

  await updateConversation(chatId, 'ASK_CLOSING_DATE', novaData);
  return `Qual o novo dia de fechamento da fatura do ${escolhido.bank.name}? (ex: 10)`;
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

  if (data.mode === 'PERFIL' && data.bankUserId) {
    await prisma.bankUser.update({
      where: { id: data.bankUserId },
      data: { closingDate: diaParaData(data.closingDay!), paymentDueDate: diaParaData(dia) },
    });
    await clearConversation(chatId);
    return `Fechamento dia ${data.closingDay} e vencimento dia ${dia} atualizados para o ${data.bankName}.`;
  }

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

  const creditLimit = await prisma.creditLimit.upsert({
    where: { bankUserId: data.bankUserId! },
    create: { bankUserId: data.bankUserId!, limit: valor },
    update: { limit: valor },
  });

  if (data.mode === 'NOVO_LIMITE') {
    const user = await prisma.user.findUniqueOrThrow({ where: { telegramChatId: chatId } });
    const responsaveis = await listarResponsaveis(user.id);

    await updateConversation(chatId, 'ASK_RESPONSIBLE_LIMITS', {
      ...data,
      creditLimitId: creditLimit.id,
      responsibles: responsaveis.map((r) => ({ id: r.id, name: r.name })),
    });
    return `Limite de R$${valor.toFixed(2)} atualizado para o ${data.bankName}.\nQuer definir um limite individual pra alguém? Responda com "nome valor" (ex: "Maria 500") ou "pronto" pra finalizar.`;
  }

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
    if (responsibles.length === 0 && data.mode === 'CADASTRO') {
      return 'Preciso de pelo menos uma pessoa. Quem usa esse cartão?';
    }

    const prefixo = responsibles.length ? `Responsáveis: ${responsibles.map((r) => r.name).join(', ')}.\n` : '';

    if (data.creditLimitId) {
      await updateConversation(chatId, 'ASK_RESPONSIBLE_LIMITS', data);
      return `${prefixo}Quer definir um limite individual pra alguém? Responda com "nome valor" (ex: "Maria 500") ou "pronto" pra finalizar.`;
    }

    await clearConversation(chatId);
    return `${prefixo}${mensagemFinal(data.mode)}`;
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { telegramChatId: chatId } });
  const responsavel = await encontrarOuCriarResponsavel(user.id, t);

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
    return mensagemFinal(data.mode);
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
