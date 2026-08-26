const TELEGRAM_API_URL = `https://api.telegram.org/bot${process.env.TELEGRAM_API}/sendMessage`;

export async function enviarMensagem(chatId: number | string, texto: string): Promise<void> {
  const response = await fetch(TELEGRAM_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      chat_id: chatId,
      text: texto,
    }),
  });

  if (!response.ok) {
    const erro = await response.text();
    throw new Error(`Falha ao enviar mensagem via Telegram: ${response.status} ${erro}`);
  }
}
