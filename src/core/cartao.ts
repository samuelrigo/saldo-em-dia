import type { Cartao } from './types';
import { diasNoMes, fmt, parse } from './dates';

const proximoMes = (y: number, m: number) => (m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 });

/** Data de fechamento da fatura em que uma compra entra (compras NO dia do fechamento ainda entram nela). */
export function fechamentoDaCompra(c: Pick<Cartao, 'diaFechamento'>, dataCompra: string): string {
  let { y, m } = parse(dataCompra);
  const { d } = parse(dataCompra);
  if (d > Math.min(c.diaFechamento, diasNoMes(y, m))) ({ y, m } = proximoMes(y, m));
  return fmt(y, m, Math.min(c.diaFechamento, diasNoMes(y, m)));
}

/** Vencimento da fatura em que uma compra entra. */
export function vencimentoDaCompra(c: Pick<Cartao, 'diaFechamento' | 'diaVencimento'>, dataCompra: string): string {
  const fechamento = fechamentoDaCompra(c, dataCompra);
  let { y, m } = parse(fechamento);
  // vencimento depois do fechamento no mesmo mês; senão, no mês seguinte
  if (c.diaVencimento <= c.diaFechamento) ({ y, m } = proximoMes(y, m));
  return fmt(y, m, Math.min(c.diaVencimento, diasNoMes(y, m)));
}
