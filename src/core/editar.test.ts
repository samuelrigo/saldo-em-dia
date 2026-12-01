import { describe, expect, it } from 'vitest';
import type { Lancamento } from './types';
import { editarOcorrencia, expandir } from './expandir';

const salario: Lancamento = {
  id: 's', tipo: 'entrada', valorCentavos: 356759, descricao: 'salário', dataInicio: '2026-12-06',
  repeticao: { kind: 'mensal' }, criadoEm: '',
};
let n = 0;
const id = () => `novo${++n}`;
const valores = (ls: Lancamento[]) =>
  ls.flatMap((l) => expandir(l, '2027-11-01', '2028-03-31')).sort((a, b) => a.data.localeCompare(b.data)).map((o) => `${o.data}:${o.valorCentavos}`);

describe('editar uma ocorrência de lançamento recorrente', () => {
  it('somente esta: muda só o valor daquele mês', () => {
    const r = editarOcorrencia(salario, { ...salario, valorCentavos: 301000 }, { data: '2028-01-06' }, 'esta', id);
    expect(r.excluir).toEqual([]);
    expect(valores(r.salvar)).toEqual(['2027-11-06:356759', '2027-12-06:356759', '2028-01-06:301000', '2028-02-06:356759', '2028-03-06:356759']);
  });

  it('somente esta com o valor original de volta remove a exceção', () => {
    const comExc = { ...salario, excecoes: { '2028-01-06': 301000 } };
    const r = editarOcorrencia(comExc, { ...comExc, valorCentavos: 356759 }, { data: '2028-01-06' }, 'esta', id);
    expect(r.salvar[0].excecoes).toBeUndefined();
  });

  it('somente esta mudando a descrição vira um lançamento avulso', () => {
    const r = editarOcorrencia(salario, { ...salario, descricao: 'salário (férias)', valorCentavos: 301000 }, { data: '2028-01-06' }, 'esta', id);
    expect(r.salvar).toHaveLength(2);
    expect(r.salvar[1].repeticao.kind).toBe('unica');
    expect(r.salvar[1].dataInicio).toBe('2028-01-06');
    expect(valores(r.salvar)).toEqual(['2027-11-06:356759', '2027-12-06:356759', '2028-01-06:301000', '2028-02-06:356759', '2028-03-06:356759']);
  });

  it('esta e as próximas: os meses anteriores ficam como estavam', () => {
    const r = editarOcorrencia(salario, { ...salario, valorCentavos: 400000 }, { data: '2028-01-06' }, 'proximas', id);
    expect(valores(r.salvar)).toEqual(['2027-11-06:356759', '2027-12-06:356759', '2028-01-06:400000', '2028-02-06:400000', '2028-03-06:400000']);
  });

  it('esta e as próximas na primeira ocorrência substitui o lançamento', () => {
    const r = editarOcorrencia(salario, { ...salario, valorCentavos: 400000 }, { data: '2026-12-06' }, 'proximas', id);
    expect(r.excluir).toEqual(['s']);
    expect(r.salvar).toHaveLength(1);
  });

  it('todas: muda a regra inteira', () => {
    const r = editarOcorrencia(salario, { ...salario, valorCentavos: 400000 }, { data: '2028-01-06' }, 'todas', id);
    expect(valores(r.salvar).every((v) => v.endsWith(':400000'))).toBe(true);
  });
});
