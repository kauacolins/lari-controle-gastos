import { Router, Request, Response } from 'express';
import { processarMensagem } from '../flows/chat';
import { enviarMensagem } from '../integrations/telegram';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  const message = req.body?.message;
  const texto = message?.text?.trim();
  const chatId = message?.chat?.id;

  if (texto && chatId) {
    try {
      const resposta = await processarMensagem(String(chatId), texto);
      await enviarMensagem(chatId, resposta);
    } catch (error) {
      console.error('Erro ao processar mensagem:', error);
      await enviarMensagem(chatId, '⚠️ Não consegui processar sua mensagem, tenta de novo.');
    }
  }

  res.sendStatus(200);
});

export default router;
