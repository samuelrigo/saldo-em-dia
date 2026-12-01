import { describe, expect, it } from 'vitest';
import type { Config, Lancamento } from './types';
import { previsaoDiaria, projetar } from './projetar';
import { resumoDoMes } from './resumo';

const cfg = (divisor: 'mes' | 30 | 31 = 30): Config => ({
  saldoInicialCentavos: 100000,
  dataSaldoInicial: '2026-11-01',
  limiteSaldoBaixoCentavos: 0,
  previsao: { divisor, itens: [{ id: 'a', descricao: 'Mercado', valorCentavos: 30000 }, { id: 'b', descricao: 'Gasolina', valorCentavos: 15000 }] },
});
const diario = (valor: number, data: string): Lancamento => ({
  id: data, tipo: 'diario', valorCentavos: valor, dataInicio: data, descricao: '', repeticao: { kind: 'unica' }, criadoEm: '',
});

describe('previsão de diário', () => {
  it('divide o total mensal pelos dias escolhidos', () => {
    expect(previsaoDiaria(cfg(30), '2027-02-10')).toBe(1500);
    expect(previsaoDiaria(cfg('mes'), '2027-02-10')).toBe(Math.round(45000 / 28));
    expect(previsaoDiaria(cfg('mes'), '2027-01-10')).toBe(Math.round(45000 / 31));
    expect(previsaoDiaria({ ...cfg(), previsao: undefined }, '2027-01-10')).toBe(0);
  });

  it('só desconta de hoje em diante', () => {
    const dias = projetar([], cfg(30), '2026-11-28', '2026-11-30', [], '2026-11-30');
    expect(dias.map((d) => d.previsaoCentavos)).toEqual([0, 0, 1500]);
    expect(dias.at(-1)!.saldoCentavos).toBe(100000 - 1500);
  });

  it('diário lançado consome a previsão do dia (sem contar duas vezes)', () => {
    const dias = projetar([diario(1000, '2026-11-30'), diario(4000, '2026-12-01')], cfg(30), '2026-11-30', '2026-12-02', [], '2026-11-30');
    expect(dias.map((d) => d.previsaoCentavos)).toEqual([500, 0, 1500]);
    expect(dias.at(-1)!.saldoCentavos).toBe(100000 - 1000 - 500 - 4000 - 1500);
  });

  it('entra na sobra e no custo de vida do mês', () => {
    const dias = projetar([], cfg(30), '2026-12-01', '2026-12-31', [], '2026-11-30');
    const r = resumoDoMes(dias);
    expect(r.previsao).toBe(31 * 1500);
    expect(r.diasComPrevisao).toBe(31);
    expect(r.custoDeVida).toBe(31 * 1500);
    expect(r.sobra).toBe(-31 * 1500);
  });
});

describe('ajuste da previsão por dia', () => {
  it('zerar os próximos dias devolve o valor ao saldo', async () => {
    const { ajustarPrevisao } = await import('./projetar');
    const c = ajustarPrevisao(cfg(30), '2026-12-01', '2026-12-03', 0, '2026-11-30');
    const dias = projetar([], c, '2026-11-30', '2026-12-04', [], '2026-11-30');
    expect(dias.map((d) => d.previsaoCentavos)).toEqual([1500, 0, 0, 0, 1500]);
    expect(dias.map((d) => !!d.previsaoAjustada)).toEqual([false, true, true, true, false]);
    expect(dias.at(-1)!.saldoCentavos).toBe(100000 - 2 * 1500);
  });

  it('compra grande + dias zerados: dá para ver se o saldo se recupera', async () => {
    const { ajustarPrevisao } = await import('./projetar');
    const c = ajustarPrevisao(cfg(30), '2026-12-01', '2026-12-10', 500, '2026-11-30');
    const dias = projetar([diario(20000, '2026-11-30')], c, '2026-11-30', '2026-12-10', [], '2026-11-30');
    // 200 de compra hoje, depois 10 dias a R$ 5 (em vez de R$ 15)
    expect(dias.at(-1)!.saldoCentavos).toBe(100000 - 20000 - 10 * 500);
  });

  it('voltar ao padrão remove o ajuste e limpa ajustes de dias passados', async () => {
    const { ajustarPrevisao } = await import('./projetar');
    let c = ajustarPrevisao(cfg(30), '2026-11-20', '2026-12-02', 0, '2026-11-01');
    c = ajustarPrevisao(c, '2026-12-01', '2026-12-01', null, '2026-11-30');
    expect(Object.keys(c.previsao!.ajustes!)).toEqual(['2026-11-30', '2026-12-02']);
    c = ajustarPrevisao(c, '2026-11-30', '2026-12-02', null, '2026-11-30');
    expect(c.previsao!.ajustes).toBeUndefined();
    expect(c.previsao!.itens).toHaveLength(2);
  });
});
