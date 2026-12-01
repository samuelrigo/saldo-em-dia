import type { Cartao, Lancamento, Ocorrencia } from './types';
import { vencimentoDaCompra } from './cartao';
import { diferencaDias, parse, somarDias, somarMeses } from './dates';

/** Valor de cada parcela: divide o total e joga os centavos que sobram nas primeiras. */
export function valorParcela(totalCentavos: number, parcelas: number, indice: number): number {
  const base = Math.floor(totalCentavos / parcelas);
  const resto = totalCentavos - base * parcelas;
  return base + (indice < resto ? 1 : 0);
}

/**
 * Gera as ocorrências de um lançamento entre `de` e `ate` (inclusive).
 * Compras no cartão (com `cartaoId` de um cartão em `cartoes`) caem no vencimento da fatura.
 */
export function expandir(l: Lancamento, de: string, ate: string, cartoes?: Map<string, Cartao>): Ocorrencia[] {
  const cartao = l.tipo === 'cartao' && l.cartaoId ? cartoes?.get(l.cartaoId) : undefined;
  // uma compra de até ~2 meses antes de `de` ainda pode vencer dentro do período
  const deIteracao = cartao ? somarDias(de, -70) : de;
  const out: Ocorrencia[] = [];
  const dia = parse(l.dataInicio).d;
  const base = { lancamentoId: l.id, tipo: l.tipo, descricao: l.descricao, ...(l.tags?.length ? { tags: l.tags } : {}) };

  const push = (dataLanc: string, valor: number, parcela?: Ocorrencia['parcela']) => {
    const data = cartao ? vencimentoDaCompra(cartao, dataLanc) : dataLanc;
    if (data < de || data > ate) return;
    const exc = l.excecoes?.[data];
    if (exc === null) return;
    out.push({
      ...base,
      data,
      valorCentavos: exc ?? valor,
      ...(parcela ? { parcela } : {}),
      ...(cartao ? { dataCompra: dataLanc, cartaoId: cartao.id } : {}),
    });
  };

  const r = l.repeticao;
  switch (r.kind) {
    case 'unica':
      push(l.dataInicio, l.valorCentavos);
      break;
    case 'parcelada':
      for (let i = 0; i < r.parcelas; i++) {
        const data = somarMeses(l.dataInicio, i, dia);
        if (data > ate) break;
        push(data, valorParcela(l.valorCentavos, r.parcelas, i), { n: i + 1, total: r.parcelas });
      }
      break;
    case 'mensal':
      for (let i = 0; ; i++) {
        const data = somarMeses(l.dataInicio, i, dia);
        if (data > ate || (r.ate && data > r.ate)) break;
        push(data, l.valorCentavos);
      }
      break;
    case 'semanal':
    case 'diaria': {
      const passo = r.kind === 'semanal' ? 7 : 1;
      // pula direto para perto de `de`, sem percorrer o passado inteiro
      const i0 = Math.max(0, Math.floor(diferencaDias(l.dataInicio, deIteracao) / passo));
      for (let data = somarDias(l.dataInicio, i0 * passo); ; data = somarDias(data, passo)) {
        if (data > ate || (r.ate && data > r.ate)) break;
        push(data, l.valorCentavos);
      }
      break;
    }
  }
  return out;
}

/**
 * "Excluir esta e as próximas": encerra o lançamento antes da ocorrência em `data`.
 * Retorna o lançamento ajustado, ou null quando não sobra nenhuma ocorrência (excluir tudo).
 */
export function encerrarAntesDe(l: Lancamento, data: string, parcela?: number): Lancamento | null {
  const r = l.repeticao;
  if (data <= l.dataInicio) return null;
  switch (r.kind) {
    case 'unica':
      return null;
    case 'parcelada': {
      const manter = (parcela ?? 1) - 1;
      if (manter < 1) return null;
      // mantém o valor de cada parcela: o novo total é a soma das parcelas que ficam
      let total = 0;
      for (let i = 0; i < manter; i++) total += valorParcela(l.valorCentavos, r.parcelas, i);
      return manter === 1
        ? { ...l, valorCentavos: total, repeticao: { kind: 'unica' } }
        : { ...l, valorCentavos: total, repeticao: { kind: 'parcelada', parcelas: manter } };
    }
    default:
      return { ...l, repeticao: { kind: r.kind, ate: somarDias(data, -1) } };
  }
}

export type EscopoEdicao = 'esta' | 'proximas' | 'todas';

/** Repetições em que dá para escolher "só esta / esta e as próximas / todas" ao editar. */
export function editavelPorOcorrencia(l: Lancamento): boolean {
  return l.repeticao.kind === 'mensal' || l.repeticao.kind === 'semanal' || l.repeticao.kind === 'diaria';
}

/**
 * Aplica a edição de uma ocorrência de um lançamento recorrente.
 * `ocorrencia.data` é a data em que ela aparece (no cartão, o vencimento) e
 * `ocorrencia.dataCompra` a data do lançamento em si (no cartão, a compra).
 * Retorna o que gravar e os ids a apagar.
 */
export function editarOcorrencia(
  original: Lancamento,
  editado: Lancamento,
  ocorrencia: { data: string; dataCompra?: string },
  escopo: EscopoEdicao,
  novoId: () => string,
): { salvar: Lancamento[]; excluir: string[] } {
  if (escopo === 'todas') return { salvar: [editado], excluir: [] };
  const dataLanc = ocorrencia.dataCompra ?? ocorrencia.data;
  const mudouData = editado.dataInicio !== original.dataInicio;
  const inicio = mudouData ? editado.dataInicio : dataLanc;

  if (escopo === 'esta') {
    const soValor =
      !mudouData &&
      editado.tipo === original.tipo &&
      editado.descricao === original.descricao &&
      editado.cartaoId === original.cartaoId &&
      JSON.stringify(editado.tags ?? []) === JSON.stringify(original.tags ?? []);
    if (soValor) {
      const excecoes = { ...original.excecoes };
      if (editado.valorCentavos === original.valorCentavos) delete excecoes[ocorrencia.data];
      else excecoes[ocorrencia.data] = editado.valorCentavos;
      return { salvar: [{ ...original, excecoes: Object.keys(excecoes).length ? excecoes : undefined }], excluir: [] };
    }
    // mudou outra coisa: tira esta ocorrência da regra e cria um lançamento avulso no lugar
    const { excecoes: _e, ...resto } = editado;
    return {
      salvar: [
        { ...original, excecoes: { ...original.excecoes, [ocorrencia.data]: null } },
        { ...resto, id: novoId(), dataInicio: inicio, repeticao: { kind: 'unica' }, criadoEm: new Date().toISOString() },
      ],
      excluir: [],
    };
  }

  // esta e as próximas: encerra a regra antiga antes desta ocorrência e começa uma nova aqui
  const antigo = encerrarAntesDe(original, dataLanc);
  const excecoes = Object.fromEntries(Object.entries(original.excecoes ?? {}).filter(([d]) => d > ocorrencia.data));
  const novo: Lancamento = {
    ...editado,
    id: novoId(),
    dataInicio: inicio,
    criadoEm: new Date().toISOString(),
    ...(Object.keys(excecoes).length ? { excecoes } : { excecoes: undefined }),
  };
  return antigo ? { salvar: [antigo, novo], excluir: [] } : { salvar: [novo], excluir: [original.id] };
}
