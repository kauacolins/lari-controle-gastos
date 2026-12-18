import Groq from 'groq-sdk';
import { z } from 'zod';
import { DadosGastoExtraido } from '../types/gasto';

const groq = new Groq();

const GastoSchema = z.object({
  descricao: z.string(),
  valor: z.number(),
  parcelado: z.boolean(),
  numeroParcelas: z.number().nullable(),
  assinatura: z.boolean(),
  responsavel: z.string(),
  banco: z.string(),
});

const SYSTEM_INSTRUCTION = `Você extrai dados de gastos financeiros a partir de mensagens de Telegram em português.
- "valor" é sempre o valor total da compra, em reais, mesmo se parcelado.
- "parcelado" é true se a mensagem mencionar parcelas; nesse caso preencha "numeroParcelas", caso contrário use null.
- "assinatura" é true se a mensagem descrever uma assinatura (ex: "fiz a assinatura de X"), caso contrário false.
- "banco" é o banco ou cartão usado (ex: nubank, inter); se não houver menção explícita, inferir pelo contexto ou usar "não informado".
- "responsavel" é quem fez o gasto, conforme mencionado na mensagem.`;

export async function extrairGasto(mensagem: string): Promise<DadosGastoExtraido> {
  const completion = await groq.chat.completions.create({
    model: 'openai/gpt-oss-20b',
    messages: [
      { role: 'system', content: SYSTEM_INSTRUCTION },
      { role: 'user', content: mensagem },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'gasto',
        strict: true,
        schema: z.toJSONSchema(GastoSchema),
      },
    },
  });

  const conteudo = completion.choices[0]?.message?.content;

  if (!conteudo) {
    throw new Error('Não foi possível extrair os dados do gasto a partir da mensagem.');
  }

  const dados = GastoSchema.parse(JSON.parse(conteudo));

  return {
    ...dados,
    numeroParcelas: dados.numeroParcelas ?? undefined,
  };
}
