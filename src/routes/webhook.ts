import { Router, Request, Response } from 'express';
import { extrairGasto } from '../services/llm';
import { salvarGasto } from '../services/gastos';
import { enviarMensagem } from '../services/whatsapp';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

router.post('/', async (req: Request, res: Response) => {
  const message = req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];

  if (message?.type === 'text') {
    const texto = message.text.body;
    const remetente = message.from;

    try {
      const dados = await extrairGasto(texto);
      await salvarGasto(dados, texto);
      console.log(`Gasto salvo: ${dados.descricao} - R$${dados.valor}`);
      await enviarMensagem(remetente, `✅ Gasto registrado: ${dados.descricao} - R$${dados.valor}`);
    } catch (error) {
      console.error('Erro ao processar mensagem de gasto:', error);
      await enviarMensagem(remetente, '⚠️ Não consegui registrar esse gasto, tenta descrever de novo.');
    }
  }

  res.sendStatus(200);
});

export default router;
