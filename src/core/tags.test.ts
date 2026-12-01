import { describe, expect, it } from 'vitest';
import type { Lancamento, Tag } from './types';
import { projetar } from './projetar';
import { resumoDoMes, totaisPorTag } from './resumo';

const tag = (id: string, ignorar: Tag['ignorar'] = []): Tag => ({ id, nome: id, cor: '#10b981', ignorar, criadoEm: '' });
const l = (tipo: Lancamento['tipo'], valorCentavos: number, dataInicio: string, tags?: string[]): Lancamento => ({
  id: `${tipo}-${dataInicio}-${valorCentavos}`, tipo, valorCentavos, dataInicio, descricao: '', repeticao: { kind: 'unica' }, criadoEm: '', tags,
});
const cfg = { saldoInicialCentavos: 100000, dataSaldoInicial: '2027-01-01', limiteSaldoBaixoCentavos: 0 };

describe('tags', () => {
  const tags = [tag('mercado'), tag('reembolsavel', ['saldos', 'custoDeVida']), tag('viagem', ['diarioMedio'])];
  const lancs = [
    l('entrada', 400000, '2027-01-05'),
    l('saida', 50000, '2027-01-10', ['mercado']),
    l('saida', 30000, '2027-01-11', ['reembolsavel']), // pago por outra pessoa
    l('diario', 31000, '2027-01-12', ['viagem']),
    l('diario', 3100, '2027-01-13'),
    l('economia', 40000, '2027-01-20', ['reembolsavel']),
  ];
  const dias = projetar(lancs, cfg, '2027-01-01', '2027-01-31', tags);

  it('tag que ignora saldos não mexe no saldo nem no guardado', () => {
    const fim = dias.at(-1)!;
    expect(fim.saldoCentavos).toBe(100000 + 400000 - 50000 - 31000 - 3100);
    expect(fim.guardadoCentavos).toBe(0);
    // mas aparece nos totais do dia
    expect(dias.find((d) => d.data === '2027-01-11')!.totais.saida).toBe(30000);
  });

  it('cada métrica respeita as suas regras', () => {
    const r = resumoDoMes(dias, tags);
    expect(r.custoDeVida).toBe(50000 + 31000 + 3100); // sem o reembolsável
    expect(r.sobra).toBe(400000 - 50000 - 30000 - 31000 - 3100 - 40000); // sobra conta tudo
    expect(r.diarioMedio).toBe(100); // sem a viagem: 3100 / 31
    expect(r.taxaEconomia).toBeCloseTo(40000 / 400000);
  });

  it('sem tags, nada é ignorado', () => {
    const r = resumoDoMes(projetar(lancs, cfg, '2027-01-01', '2027-01-31'));
    expect(r.custoDeVida).toBe(50000 + 30000 + 31000 + 3100);
  });

  it('totais por tag, incluindo sem tag', () => {
    const t = totaisPorTag(dias);
    expect(t.get('mercado')).toEqual({ entradas: 0, gastos: 50000, economias: 0, qtd: 1 });
    expect(t.get('reembolsavel')).toEqual({ entradas: 0, gastos: 30000, economias: 40000, qtd: 2 });
    expect(t.get(null)!.qtd).toBe(2);
  });
});
