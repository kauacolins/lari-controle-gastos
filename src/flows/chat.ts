import prisma from '../db/prisma';
import { getConversationState } from '../repositories/conversationState';
import { iniciarOnboarding, continuarOnboarding, processarComando } from './onboarding';
import { registrarGasto } from './gastos';

export async function processarMensagem(chatId: string, texto: string): Promise<string> {
  const state = await getConversationState(chatId);

  // Comandos interrompem qualquer etapa em andamento, exceto o cadastro
  // inicial (o usuário ainda não tem conta completa pra editar).
  if (state && state.data.mode !== 'CADASTRO' && texto.startsWith('/')) {
    return processarComando(chatId, texto, true);
  }

  if (state) {
    return continuarOnboarding(chatId, state, texto);
  }

  const user = await prisma.user.findUnique({ where: { telegramChatId: chatId } });
  if (!user) {
    return iniciarOnboarding(chatId);
  }

  if (texto.startsWith('/')) {
    return processarComando(chatId, texto);
  }

  return registrarGasto(user, texto);
}
