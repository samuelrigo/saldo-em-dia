// Datas sempre como string 'AAAA-MM-DD', sem fuso horário.

const pad = (n: number) => String(n).padStart(2, '0');

export function parse(d: string): { y: number; m: number; d: number } {
  const [y, m, dd] = d.split('-').map(Number);
  return { y, m, d: dd };
}

export function fmt(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function diasNoMes(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Soma meses mantendo o dia; se o mês for curto, cai no último dia. */
export function somarMeses(data: string, meses: number, diaDesejado?: number): string {
  const { y, m, d } = parse(data);
  const total = y * 12 + (m - 1) + meses;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const dia = Math.min(diaDesejado ?? d, diasNoMes(ny, nm));
  return fmt(ny, nm, dia);
}

export function somarDias(data: string, dias: number): string {
  const { y, m, d } = parse(data);
  const dt = new Date(Date.UTC(y, m - 1, d + dias));
  return fmt(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function diferencaDias(de: string, ate: string): number {
  const a = parse(de), b = parse(ate);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 864e5);
}

export function mesDe(data: string): string {
  return data.slice(0, 7);
}

export function hoje(): string {
  const n = new Date();
  return fmt(n.getFullYear(), n.getMonth() + 1, n.getDate());
}

export function primeiroDia(mes: string): string {
  return `${mes}-01`;
}

export function ultimoDia(mes: string): string {
  const [y, m] = mes.split('-').map(Number);
  return fmt(y, m, diasNoMes(y, m));
}

export function somarMesesMes(mes: string, n: number): string {
  return mesDe(somarMeses(`${mes}-01`, n));
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function nomeMes(mes: string): string {
  const [y, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} de ${y}`;
}

export function mesCurto(mes: string): string {
  const [y, m] = mes.split('-').map(Number);
  return `${MESES_CURTOS[m - 1]}/${y}`;
}

export function dataBR(data: string): string {
  const { y, m, d } = parse(data);
  return `${pad(d)}/${pad(m)}/${y}`;
}
