import { describe, expect, it } from 'vitest';
import type { Config, Lancamento } from './types';
import { expandir, valorParcela } from './expandir';
import { projetar, totaisDoPeriodo } from './projetar';
import { somarMeses, somarDias } from './dates';
import { formatar, formatarCompacto, parseValor } from './money';

let seq = 0;
const lanc = (p: Partial<Lancamento> & Pick<Lancamento, 'tipo' | 'valorCentavos' | 'dataInicio'>): Lancamento => ({
  id: `l${++seq}`,
  descricao: '',
  repeticao: { kind: 'unica' },
  criadoEm: '2026-01-01',
  ...p,
});

describe('datas', () => {
  it('dia 31 cai no último dia de meses curtos', () => {
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(somarMeses('2028-01-31', 1)).toBe('2028-02-29');
    expect(somarMeses('2026-10-31', 1)).toBe('2026-11-30');
    expect(somarMeses('2026-12-15', 1)).toBe('2027-01-15');
  });
  it('soma dias atravessando o ano', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('dinheiro', () => {
  it('formata em reais', () => {
    expect(formatar(43700)).toBe('R$ 437,00');
    expect(formatar(-40046)).toBe('-R$ 400,46');
  });
  it('formata compacto para o horizonte', () => {
    expect(formatarCompacto(0)).toBe('0');
    expect(formatarCompacto(34950)).toBe('349,5');
    expect(formatarCompacto(-40046)).toBe('-400,5');
    expect(formatarCompacto(180000)).toBe('1,8k');
    expect(formatarCompacto(498601)).toBe('4,99k');
    expect(formatarCompacto(1250000)).toBe('12,5k');
    expect(formatarCompacto(123456789)).toBe('1,23mi');
  });
  it('lê valores digitados', () => {
    expect(parseValor('1.232,00')).toBe(123200);
    expect(parseValor('437')).toBe(43700);
    expect(parseValor('972,08')).toBe(97208);
    expect(parseValor('10.50')).toBe(1050);
    expect(parseValor('1.000')).toBe(100000);
    expect(parseValor('abc')).toBeNull();
  });
});

describe('expandir', () => {
  it('mensal no dia 31 mantém o dia 31 quando o mês permite', () => {
    const l = lanc({ tipo: 'entrada', valorCentavos: 100, dataInicio: '2026-01-31', repeticao: { kind: 'mensal' } });
    expect(expandir(l, '2026-01-01', '2026-04-30').map((o) => o.data)).toEqual([
      '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30',
    ]);
  });
  it('mensal respeita a data final', () => {
    const l = lanc({ tipo: 'saida', valorCentavos: 100, dataInicio: '2026-01-15', repeticao: { kind: 'mensal', ate: '2026-03-15' } });
    expect(expandir(l, '2026-01-01', '2026-12-31')).toHaveLength(3);
  });
  it('parcelado divide o total, numera e respeita o período', () => {
    const l = lanc({ tipo: 'cartao', valorCentavos: 20000, dataInicio: '2026-11-18', repeticao: { kind: 'parcelada', parcelas: 4 } });
    const os = expandir(l, '2026-12-01', '2027-12-31');
    expect(os.map((o) => [o.data, o.parcela?.n, o.valorCentavos])).toEqual([
      ['2026-12-18', 2, 5000], ['2027-01-18', 3, 5000], ['2027-02-18', 4, 5000],
    ]);
  });
  it('parcelas somam exatamente o total, sobra nos primeiros centavos', () => {
    expect([0, 1, 2].map((i) => valorParcela(10000, 3, i))).toEqual([3334, 3333, 3333]);
    const total = Array.from({ length: 7 }, (_, i) => valorParcela(99999, 7, i)).reduce((a, b) => a + b);
    expect(total).toBe(99999);
  });
  it('semanal repete a cada 7 dias, mesmo começando bem antes do período', () => {
    const l = lanc({ tipo: 'diario', valorCentavos: 100, dataInicio: '2026-01-05', repeticao: { kind: 'semanal' } });
    expect(expandir(l, '2026-12-01', '2026-12-31').map((o) => o.data)).toEqual([
      '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28',
    ]);
  });
  it('diária com data final', () => {
    const l = lanc({ tipo: 'diario', valorCentavos: 100, dataInicio: '2026-12-29', repeticao: { kind: 'diaria', ate: '2027-01-02' } });
    expect(expandir(l, '2026-12-01', '2027-12-31').map((o) => o.data)).toEqual([
      '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02',
    ]);
  });
  it('exceções trocam o valor ou pulam uma ocorrência', () => {
    const l = lanc({
      tipo: 'entrada', valorCentavos: 75000, dataInicio: '2026-12-30', repeticao: { kind: 'mensal' },
      excecoes: { '2027-01-30': 80000, '2027-02-28': null },
    });
    expect(expandir(l, '2026-12-01', '2027-03-31').map((o) => o.valorCentavos)).toEqual([75000, 80000, 75000]);
  });
});

describe('projetar — números reais do app atual', () => {
  const cfg = (saldo: number, data: string): Config => ({ saldoInicialCentavos: saldo, dataSaldoInicial: data, limiteSaldoBaixoCentavos: 100000 });

  it('dezembro/2026 fica negativo do dia 18 ao 29', () => {
    const lancs = [
      lanc({ tipo: 'saida', valorCentavos: 43700, dataInicio: '2026-12-15' }),
      lanc({ tipo: 'entrada', valorCentavos: 123200, dataInicio: '2026-12-18' }),
      lanc({ tipo: 'cartao', valorCentavos: 240130, dataInicio: '2026-12-18' }),
      lanc({ tipo: 'entrada', valorCentavos: 75000, dataInicio: '2026-12-30' }),
    ];
    const dias = projetar(lancs, cfg(120584, '2026-12-15'), '2026-12-15', '2026-12-31');
    const saldo = (d: string) => dias.find((x) => x.data === d)!.saldoCentavos;
    expect(saldo('2026-12-15')).toBe(76884);
    expect(saldo('2026-12-18')).toBe(-40046);
    expect(saldo('2026-12-29')).toBe(-40046);
    expect(saldo('2026-12-30')).toBe(34954);
    expect(dias.filter((d) => d.status === 'negativo').map((d) => d.data)).toHaveLength(12);
  });

  it('janeiro/2027 bate com o app atual', () => {
    const lancs = [
      lanc({ tipo: 'saida', valorCentavos: 43700, dataInicio: '2027-01-15' }),
      lanc({ tipo: 'cartao', valorCentavos: 97208, dataInicio: '2027-01-18' }),
      lanc({ tipo: 'economia', valorCentavos: 100000, dataInicio: '2027-01-29' }),
      lanc({ tipo: 'entrada', valorCentavos: 75000, dataInicio: '2027-01-30' }),
    ];
    const dias = projetar(lancs, cfg(266037, '2027-01-15'), '2027-01-01', '2027-01-31');
    const saldo = (d: string) => dias.find((x) => x.data === d)!.saldoCentavos;
    expect(saldo('2027-01-15')).toBe(222337);
    expect(saldo('2027-01-18')).toBe(125129);
    expect(saldo('2027-01-29')).toBe(25129);
    expect(saldo('2027-01-30')).toBe(100129);
    expect(dias.find((x) => x.data === '2027-01-29')!.status).toBe('baixo');
    const t = totaisDoPeriodo(dias);
    expect(t.cartao).toBe(97208);
    expect(t.economia).toBe(100000);
  });

  it('economias descontam do saldo e acumulam à parte', () => {
    const lancs = [lanc({ tipo: 'economia', valorCentavos: 100000, dataInicio: '2027-01-29', repeticao: { kind: 'mensal' } })];
    const c = { ...cfg(500000, '2027-01-01'), economiasIniciaisCentavos: 300000 };
    const dias = projetar(lancs, c, '2027-01-01', '2027-02-28');
    const dia = (d: string) => dias.find((x) => x.data === d)!;
    expect(dia('2027-01-28')).toMatchObject({ saldoCentavos: 500000, guardadoCentavos: 300000 });
    expect(dia('2027-01-29')).toMatchObject({ saldoCentavos: 400000, guardadoCentavos: 400000 });
    expect(dia('2027-02-28')).toMatchObject({ saldoCentavos: 300000, guardadoCentavos: 500000 });
  });

  it('saldo alto fica verde-escuro só quando configurado', () => {
    const lancs = [lanc({ tipo: 'entrada', valorCentavos: 400000, dataInicio: '2027-01-02' })];
    const com = projetar(lancs, { ...cfg(100000, '2027-01-01'), limiteSaldoAltoCentavos: 300000 }, '2027-01-01', '2027-01-02');
    expect(com.map((d) => d.status)).toEqual(['ok', 'alto']);
    const sem = projetar(lancs, cfg(100000, '2027-01-01'), '2027-01-01', '2027-01-02');
    expect(sem.map((d) => d.status)).toEqual(['ok', 'ok']);
  });

  it('dias antes do saldo inicial ficam vazios', () => {
    const dias = projetar([], cfg(5000, '2026-11-01'), '2026-10-30', '2026-11-01');
    expect(dias.map((d) => d.status)).toEqual(['vazio', 'vazio', 'baixo']);
  });

  it('período visível depois do saldo inicial carrega o saldo acumulado', () => {
    const lancs = [lanc({ tipo: 'entrada', valorCentavos: 1000, dataInicio: '2026-12-05', repeticao: { kind: 'mensal' } })];
    const dias = projetar(lancs, cfg(0, '2026-12-01'), '2027-03-01', '2027-03-31');
    expect(dias[0].saldoCentavos).toBe(3000);
    expect(dias.at(-1)!.saldoCentavos).toBe(4000);
  });
});

describe('encerrarAntesDe (excluir esta e as próximas)', () => {
  it('recorrência ganha data final no dia anterior', async () => {
    const { encerrarAntesDe } = await import('./expandir');
    const l = lanc({ tipo: 'entrada', valorCentavos: 75000, dataInicio: '2026-10-30', repeticao: { kind: 'mensal' } });
    const novo = encerrarAntesDe(l, '2026-12-30')!;
    expect(novo.repeticao).toEqual({ kind: 'mensal', ate: '2026-12-29' });
    expect(expandir(novo, '2026-01-01', '2027-12-31').map((o) => o.data)).toEqual(['2026-10-30', '2026-11-30']);
  });
  it('na primeira ocorrência exclui tudo', async () => {
    const { encerrarAntesDe } = await import('./expandir');
    const l = lanc({ tipo: 'diario', valorCentavos: 100, dataInicio: '2026-12-01', repeticao: { kind: 'semanal' } });
    expect(encerrarAntesDe(l, '2026-12-01')).toBeNull();
  });
  it('parcelado mantém o valor das parcelas que ficam', async () => {
    const { encerrarAntesDe } = await import('./expandir');
    const l = lanc({ tipo: 'cartao', valorCentavos: 10000, dataInicio: '2026-11-18', repeticao: { kind: 'parcelada', parcelas: 3 } });
    const antes = expandir(l, '2026-01-01', '2027-12-31').map((o) => o.valorCentavos); // 3334, 3333, 3333
    const novo = encerrarAntesDe(l, '2027-01-18', 3)!;
    expect(expandir(novo, '2026-01-01', '2027-12-31').map((o) => o.valorCentavos)).toEqual(antes.slice(0, 2));
    const so1 = encerrarAntesDe(l, '2026-12-18', 2)!;
    expect(so1.repeticao).toEqual({ kind: 'unica' });
    expect(so1.valorCentavos).toBe(3334);
  });
});
