import { describe, expect, it } from 'vitest';
import type { Cartao, Lancamento } from './types';
import { fechamentoDaCompra, vencimentoDaCompra } from './cartao';
import { expandir } from './expandir';
import { projetar } from './projetar';

const nubank: Cartao = { id: 'nu', nome: 'Nubank', diaFechamento: 10, diaVencimento: 18, criadoEm: '' };
const virada: Cartao = { id: 'vi', nome: 'Virada', diaFechamento: 28, diaVencimento: 5, criadoEm: '' };
const compra = (p: Partial<Lancamento>): Lancamento => ({
  id: 'c', tipo: 'cartao', valorCentavos: 10000, descricao: '', dataInicio: '2026-11-13', repeticao: { kind: 'unica' }, criadoEm: '', cartaoId: 'nu', ...p,
});

describe('fatura do cartão', () => {
  it('compra depois do fechamento vai para a próxima fatura', () => {
    expect(vencimentoDaCompra(nubank, '2026-11-13')).toBe('2026-12-18');
    expect(vencimentoDaCompra(nubank, '2026-11-11')).toBe('2026-12-18');
  });
  it('compra até o dia do fechamento entra na fatura atual', () => {
    expect(vencimentoDaCompra(nubank, '2026-11-10')).toBe('2026-11-18');
    expect(vencimentoDaCompra(nubank, '2026-11-02')).toBe('2026-11-18');
  });
  it('vencimento antes do fechamento cai no mês seguinte (inclusive na virada do ano)', () => {
    expect(vencimentoDaCompra(virada, '2026-11-20')).toBe('2026-12-05');
    expect(vencimentoDaCompra(virada, '2026-12-29')).toBe('2027-02-05');
    expect(fechamentoDaCompra(virada, '2026-12-29')).toBe('2027-01-28');
  });
  it('fechamento no dia 31 respeita meses curtos', () => {
    expect(fechamentoDaCompra({ diaFechamento: 31 }, '2027-02-28')).toBe('2027-02-28');
  });
  it('parcelas caem uma em cada fatura', () => {
    const l = compra({ valorCentavos: 30000, repeticao: { kind: 'parcelada', parcelas: 3 } });
    const os = expandir(l, '2026-01-01', '2027-12-31', new Map([['nu', nubank]]));
    expect(os.map((o) => [o.dataCompra, o.data, o.valorCentavos])).toEqual([
      ['2026-11-13', '2026-12-18', 10000],
      ['2026-12-13', '2027-01-18', 10000],
      ['2027-01-13', '2027-02-18', 10000],
    ]);
  });
  it('compra antes do período que vence dentro dele aparece', () => {
    const os = expandir(compra({}), '2026-12-01', '2026-12-31', new Map([['nu', nubank]]));
    expect(os.map((o) => o.data)).toEqual(['2026-12-18']);
  });
  it('sem cartão cadastrado, cai na própria data', () => {
    expect(expandir(compra({ cartaoId: undefined }), '2026-11-01', '2026-12-31').map((o) => o.data)).toEqual(['2026-11-13']);
  });
  it('saldo só sai no vencimento', () => {
    const cfg = { saldoInicialCentavos: 50000, dataSaldoInicial: '2026-11-01', limiteSaldoBaixoCentavos: 0 };
    const dias = projetar([compra({})], cfg, '2026-11-01', '2026-12-31', [], undefined, [nubank]);
    const saldo = (d: string) => dias.find((x) => x.data === d)!.saldoCentavos;
    expect(saldo('2026-11-13')).toBe(50000);
    expect(saldo('2026-12-17')).toBe(50000);
    expect(saldo('2026-12-18')).toBe(40000);
  });
});
