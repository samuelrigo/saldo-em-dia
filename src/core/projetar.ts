import type { Cartao, Config, Dia, Lancamento, Ocorrencia, Tag, Tipo } from './types';
import { ignoraEm } from './types';
import { expandir } from './expandir';
import { diasNoMes, parse, somarDias } from './dates';

const SINAL: Record<Tipo, 1 | -1> = { entrada: 1, saida: -1, diario: -1, economia: -1, cartao: -1 };

/** Valor previsto por dia para a data, conforme a previsão de diário configurada. */
export function previsaoDiaria(cfg: Config, data: string): number {
  const p = cfg.previsao;
  const ajuste = p?.ajustes?.[data];
  if (ajuste !== undefined) return ajuste;
  return previsaoPadrao(cfg, data);
}

/** Previsão do dia sem considerar ajustes manuais. */
export function previsaoPadrao(cfg: Config, data: string): number {
  const p = cfg.previsao;
  if (!p?.itens.length) return 0;
  const total = p.itens.reduce((s, i) => s + i.valorCentavos, 0);
  const { y, m } = parse(data);
  const dias = p.divisor === 'mes' ? diasNoMes(y, m) : p.divisor;
  return Math.round(total / dias);
}

const zeros = (): Record<Tipo, number> => ({ entrada: 0, saida: 0, diario: 0, economia: 0, cartao: 0 });

/**
 * Projeta o saldo dia a dia. O cálculo sempre começa em cfg.dataSaldoInicial
 * (mesmo que o período pedido comece depois); retorna só os dias entre `de` e `ate`.
 */
/**
 * `hojeISO`: a partir deste dia (inclusive) a previsão de diário é descontada do saldo.
 * Diários lançados no dia consomem a previsão daquele dia, para não contar duas vezes.
 */
export function projetar(
  lancs: Lancamento[],
  cfg: Config,
  de: string,
  ate: string,
  tags: Tag[] = [],
  hojeISO?: string,
  cartoes: Cartao[] = [],
): Dia[] {
  const mapaCartoes = new Map(cartoes.map((c) => [c.id, c]));
  const mapaTags = new Map(tags.map((t) => [t.id, t]));
  const inicio = cfg.dataSaldoInicial < de ? cfg.dataSaldoInicial : de;
  const porData = new Map<string, Ocorrencia[]>();
  for (const l of lancs) {
    for (const o of expandir(l, inicio, ate, mapaCartoes)) {
      const lista = porData.get(o.data);
      if (lista) lista.push(o);
      else porData.set(o.data, [o]);
    }
  }

  const dias: Dia[] = [];
  let saldo = 0;
  let guardado = 0;
  for (let d = inicio; d <= ate; d = somarDias(d, 1)) {
    if (d === cfg.dataSaldoInicial) {
      saldo = cfg.saldoInicialCentavos;
      guardado = cfg.economiasIniciaisCentavos ?? 0;
    }
    const ocorrencias = porData.get(d) ?? [];
    const totais = zeros();
    // antes da data do saldo inicial, nada é contabilizado
    const conta = d >= cfg.dataSaldoInicial;
    for (const o of ocorrencias) {
      totais[o.tipo] += o.valorCentavos;
      if (conta && !ignoraEm(o, 'saldos', mapaTags)) {
        saldo += SINAL[o.tipo] * o.valorCentavos;
        if (o.tipo === 'economia') guardado += o.valorCentavos;
      }
    }
    let previsao = 0;
    const ajustada = !!(hojeISO && d >= hojeISO && cfg.previsao?.ajustes && d in cfg.previsao.ajustes);
    if (conta && hojeISO && d >= hojeISO) {
      previsao = Math.max(0, previsaoDiaria(cfg, d) - totais.diario);
      saldo -= previsao;
    }
    if (d >= de) {
      const alto = cfg.limiteSaldoAltoCentavos;
      const status = !conta
        ? 'vazio'
        : saldo < 0
          ? 'negativo'
          : saldo < cfg.limiteSaldoBaixoCentavos
            ? 'baixo'
            : alto !== undefined && alto > 0 && saldo >= alto
              ? 'alto'
              : 'ok';
      dias.push({ data: d, totais, saldoCentavos: conta ? saldo : 0, guardadoCentavos: conta ? guardado : 0, previsaoCentavos: previsao, ...(ajustada ? { previsaoAjustada: true } : {}), status, ocorrencias });
    }
  }
  return dias;
}

export function totaisDoPeriodo(dias: Dia[]): Record<Tipo, number> {
  const t = zeros();
  for (const d of dias) for (const k of Object.keys(t) as Tipo[]) t[k] += d.totais[k];
  return t;
}

/**
 * Troca a previsão de diário de `de` até `ate` (inclusive) por `valor`;
 * `valor` null volta esses dias para o padrão. Remove ajustes de dias já passados.
 */
export function ajustarPrevisao(cfg: Config, de: string, ate: string, valor: number | null, hojeISO: string): Config {
  const base = cfg.previsao ?? { itens: [], divisor: 'mes' as const };
  const ajustes: Record<string, number> = {};
  for (const [d, v] of Object.entries(base.ajustes ?? {})) if (d >= hojeISO) ajustes[d] = v;
  for (let d = de; d <= ate; d = somarDias(d, 1)) {
    if (valor === null) delete ajustes[d];
    else ajustes[d] = valor;
  }
  const { ajustes: _antigo, ...resto } = base;
  return { ...cfg, previsao: Object.keys(ajustes).length ? { ...resto, ajustes } : resto };
}
