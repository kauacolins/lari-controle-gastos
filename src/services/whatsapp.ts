const GRAPH_API_URL = `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

export async function enviarMensagem(para: string, texto: string): Promise<void> {
  const response = await fetch(GRAPH_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json'qyu,
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: para,
      type: 'text',
      text: { body: texto },
    }),
  });

  if (!response.ok) {
    const erro = await response.text();
    throw new Error(`Falha ao enviar mensagem via WhatsApp: ${response.status} ${erro}`);
  }
}
