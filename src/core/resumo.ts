import type { AreaCalculo, Dia, Ocorrencia, Tag, Tipo } from './types';
import { ignoraEm } from './types';
import { totaisDoPeriodo } from './projetar';

export interface ResumoMes {
  /** soma de tudo que foi lançado, por tipo (sem filtro de tags) */
  totais: Record<Tipo, number>;
  /** entradas − saídas − diários − economias − cartão − previsão de diário */
  sobra: number;
  /** saídas + diários + cartão + previsão de diário (o que custa viver no mês, sem contar o que foi guardado) */
  custoDeVida: number;
  /** entradas consideradas no custo de vida (para comparar com a renda) */
  entradasCustoDeVida: number;
  /** economias ÷ entradas (0 a 1); null quando não houve entrada */
  taxaEconomia: number | null;
  economiasTaxa: number;
  /** diários ÷ dias do mês */
  diarioMedio: number;
  diariosMedia: number;
  diasNoMes: number;
  /** previsão de diário descontada no mês (só dias de hoje em diante) */
  previsao: number;
  diasComPrevisao: number;
  ocorrencias: Ocorrencia[];
}

const zeros = (): Record<Tipo, number> => ({ entrada: 0, saida: 0, diario: 0, economia: 0, cartao: 0 });

export function resumoDoMes(dias: Dia[], tags: Tag[] = []): ResumoMes {
  const mapa = new Map(tags.map((t) => [t.id, t]));
  const ocorrencias = dias.flatMap((d) => d.ocorrencias);
  const somaPara = (area: AreaCalculo) => {
    const t = zeros();
    for (const o of ocorrencias) if (!ignoraEm(o, area, mapa)) t[o.tipo] += o.valorCentavos;
    return t;
  };
  const s = somaPara('sobra');
  const e = somaPara('economia');
  const c = somaPara('custoDeVida');
  const d = somaPara('diarioMedio');
  const previsao = dias.reduce((acc, x) => acc + x.previsaoCentavos, 0);
  return {
    totais: totaisDoPeriodo(dias),
    sobra: s.entrada - s.saida - s.diario - s.cartao - s.economia - previsao,
    custoDeVida: c.saida + c.diario + c.cartao + previsao,
    entradasCustoDeVida: c.entrada,
    taxaEconomia: e.entrada > 0 ? e.economia / e.entrada : null,
    economiasTaxa: e.economia,
    diarioMedio: dias.length ? Math.round(d.diario / dias.length) : 0,
    diariosMedia: d.diario,
    diasNoMes: dias.length,
    previsao,
    diasComPrevisao: dias.filter((x) => x.previsaoCentavos > 0).length,
    ocorrencias,
  };
}

/** Total por tag no período (uma movimentação com 2 tags conta nas duas). */
export function totaisPorTag(dias: Dia[]): Map<string | null, { entradas: number; gastos: number; economias: number; qtd: number }> {
  const out = new Map<string | null, { entradas: number; gastos: number; economias: number; qtd: number }>();
  for (const o of dias.flatMap((x) => x.ocorrencias)) {
    for (const id of o.tags?.length ? o.tags : [null]) {
      const r = out.get(id) ?? { entradas: 0, gastos: 0, economias: 0, qtd: 0 };
      if (o.tipo === 'entrada') r.entradas += o.valorCentavos;
      else if (o.tipo === 'economia') r.economias += o.valorCentavos;
      else r.gastos += o.valorCentavos;
      r.qtd++;
      out.set(id, r);
    }
  }
  return out;
}
