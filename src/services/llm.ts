import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { DadosGastoExtraido } from '../types/gasto';

const ai = new GoogleGenAI({});

const GastoSchema = z.object({
  descricao: z.string(),
  valor: z.number(),
  parcelado: z.boolean(),
  numeroParcelas: z.number().optional(),
  responsavel: z.string(),
  banco: z.string(),
});

const SYSTEM_INSTRUCTION = `Você extrai dados de gastos financeiros a partir de mensagens de WhatsApp em português.
- "valor" é sempre o valor total da compra, em reais, mesmo se parcelado.
- "parcelado" é true se a mensagem mencionar parcelas; nesse caso preencha "numeroParcelas".
- "banco" é o banco ou cartão usado (ex: nubank, inter); se não houver menção explícita, inferir pelo contexto ou usar "não informado".
- "responsavel" é quem fez o gasto, conforme mencionado na mensagem.`;

export async function extrairGasto(mensagem: string): Promise<DadosGastoExtraido> {
  const interaction = await ai.interactions.create({
    model: 'gemini-3.1-flash-lite',
    input: mensagem,
    system_instruction: SYSTEM_INSTRUCTION,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: z.toJSONSchema(GastoSchema),
    },
  });

  if (!interaction.output_text) {
    throw new Error('Não foi possível extrair os dados do gasto a partir da mensagem.');
  }

  return GastoSchema.parse(JSON.parse(interaction.output_text));
}
