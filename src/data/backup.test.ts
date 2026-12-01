import { describe, expect, it } from 'vitest';
import { gerarBackup, lerBackup, lerCSV } from './backup';

describe('backup', () => {
  it('ida e volta do JSON', () => {
    const b = gerarBackup({ saldoInicialCentavos: 1, dataSaldoInicial: '2026-12-01', limiteSaldoBaixoCentavos: 0 }, [
      { id: 'a', tipo: 'saida', valorCentavos: 43700, descricao: 'x', dataInicio: '2026-12-15', repeticao: { kind: 'mensal' }, criadoEm: 'x' },
    ]);
    expect(lerBackup(JSON.stringify(b)).lancamentos[0].valorCentavos).toBe(43700);
  });
  it('rejeita arquivo estranho', () => {
    expect(() => lerBackup('{"foo":1}')).toThrow();
  });
  it('lê CSV com cabeçalho, acentos e erros', () => {
    let n = 0;
    const r = lerCSV('data;tipo;valor;descricao\n18/12/2026;Cartão;2.401,30;Fatura\n2026-12-30;entrada;750;Salário\nlixo', () => `id${n++}`);
    expect(r.lancamentos.map((l) => [l.dataInicio, l.tipo, l.valorCentavos])).toEqual([
      ['2026-12-18', 'cartao', 240130], ['2026-12-30', 'entrada', 75000],
    ]);
    expect(r.erros).toHaveLength(1);
  });
});

describe('troca de nome', () => {
  it('aceita backups antigos (saldo-diario) e gera com o nome novo', () => {
    const antigo = { app: 'saldo-diario', versao: 1, exportadoEm: '', config: { saldoInicialCentavos: 0, dataSaldoInicial: '2026-12-01', limiteSaldoBaixoCentavos: 0 }, lancamentos: [] };
    expect(lerBackup(JSON.stringify(antigo)).lancamentos).toEqual([]);
    expect(gerarBackup(antigo.config, []).app).toBe('finance-app');
  });
});
