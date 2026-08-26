import { Router, Request, Response } from 'express';
import { extrairGasto } from '../services/llm';
import { salvarGasto } from '../services/gastos';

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

    try {
      const dados = await extrairGasto(texto);
      await salvarGasto(dados, texto);
      console.log(`Gasto salvo: ${dados.descricao} - R$${dados.valor}`);
    } catch (error) {
      console.error('Erro ao processar mensagem de gasto:', error);
    }
  }

  res.sendStatus(200);
});

export default router;
