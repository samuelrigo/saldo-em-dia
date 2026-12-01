import { describe, expect, it } from 'vitest';
import type { Lancamento } from './types';
import { projetar } from './projetar';
import { resumoDoMes } from './resumo';

const l = (tipo: Lancamento['tipo'], valorCentavos: number, dataInicio: string): Lancamento => ({
  id: `${tipo}-${dataInicio}`, tipo, valorCentavos, dataInicio, descricao: '', repeticao: { kind: 'unica' }, criadoEm: '',
});

describe('resumoDoMes — janeiro/2027 do app atual', () => {
  const lancs = [
    l('entrada', 356759, '2027-01-06'), l('entrada', 75000, '2027-01-30'),
    l('saida', 35676, '2027-01-06'), l('saida', 25000, '2027-01-07'), l('saida', 65000, '2027-01-08'), l('saida', 43700, '2027-01-15'),
    l('economia', 100000, '2027-01-29'), l('cartao', 97208, '2027-01-18'), l('diario', 3100, '2027-01-10'),
  ];
  const dias = projetar(lancs, { saldoInicialCentavos: 0, dataSaldoInicial: '2027-01-01', limiteSaldoBaixoCentavos: 0 }, '2027-01-01', '2027-01-31');
  const r = resumoDoMes(dias);

  it('soma os tipos', () => {
    expect(r.totais.entrada).toBe(431759);
    expect(r.totais.saida).toBe(169376);
  });
  it('calcula sobra, custo de vida, taxa de economia e diário médio', () => {
    expect(r.custoDeVida).toBe(169376 + 3100 + 97208);
    expect(r.sobra).toBe(431759 - 169376 - 3100 - 97208 - 100000);
    expect(r.taxaEconomia).toBeCloseTo(100000 / 431759);
    expect(r.diarioMedio).toBe(100);
    expect(r.diasNoMes).toBe(31);
  });
  it('sem entradas a taxa de economia é nula', () => {
    expect(resumoDoMes([]).taxaEconomia).toBeNull();
  });
});
