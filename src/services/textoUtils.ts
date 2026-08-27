export function parseSimNao(texto: string): boolean | null {
  const t = texto.trim().toLowerCase();
  if (['sim', 's', 'yes', 'y'].includes(t)) return true;
  if (['não', 'nao', 'n', 'no'].includes(t)) return false;
  return null;
}

export function parseDiaDoMes(texto: string): number | null {
  const n = parseInt(texto.trim(), 10);
  if (!Number.isFinite(n) || n < 1 || n > 31) return null;
  return n;
}

export function parseValor(texto: string): number | null {
  let s = texto.trim();
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function diaParaData(dia: number): Date {
  const hoje = new Date();
  return new Date(hoje.getFullYear(), hoje.getMonth(), dia);
}
