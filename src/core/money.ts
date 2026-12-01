const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatar(centavos: number): string {
  return fmtBRL.format(centavos / 100).replace(/ /g, ' ');
}

/** Aceita "1.234,56", "1234,56", "1234.56", "R$ 437" → centavos. null se inválido. */
export function parseValor(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, '').trim();
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

export function paraInput(centavos: number): string {
  return (centavos / 100).toFixed(2).replace('.', ',');
}

const fmtCurto = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const fmtMil = new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 3 });

/** Valor compacto, sem "R$": 349,5 · 1,8k · 12,5k · 1,2mi */
export function formatarCompacto(centavos: number): string {
  const v = centavos / 100;
  const a = Math.abs(v);
  if (a < 1000) return fmtCurto.format(v);
  if (a < 1_000_000) return `${fmtMil.format(v / 1000)}k`;
  return `${fmtMil.format(v / 1_000_000)}mi`;
}
