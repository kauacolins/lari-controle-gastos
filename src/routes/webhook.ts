import { Router, Request, Response } from 'express';
import { extrairGasto } from '../services/llm';
import { salvarGasto } from '../services/gastos';
import { enviarMensagem } from '../services/telegram';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  const message = req.body?.message;
  const texto = message?.text;
  const chatId = message?.chat?.id;

  if (texto && chatId) {
    try {
      const dados = await extrairGasto(texto);
      await salvarGasto(dados, texto);
      console.log(`Gasto salvo: ${dados.descricao} - R$${dados.valor}`);
      await enviarMensagem(chatId, `✅ Gasto registrado: ${dados.descricao} - R$${dados.valor}`);
    } catch (error) {
      console.error('Erro ao processar mensagem de gasto:', error);
      await enviarMensagem(chatId, '⚠️ Não consegui registrar esse gasto, tenta descrever de novo.');
    }
  }

  res.sendStatus(200);
});

export default router;
