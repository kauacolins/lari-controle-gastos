import prisma from '../db/prisma';
import { getConversationState } from '../repositories/conversationState';
import { iniciarOnboarding, continuarOnboarding, processarComando } from './onboarding';
import { registrarGasto } from './gastos';

export async function processarMensagem(chatId: string, texto: string): Promise<string> {
  const state = await getConversationState(chatId);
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
