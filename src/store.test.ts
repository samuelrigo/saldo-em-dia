import { describe, expect, it, vi } from 'vitest';
import type { Lancamento } from './core/types';
import type { Repositorio } from './data/repositorio';
import { useStore } from './store';

const lanc = (id: string): Lancamento => ({ id, tipo: 'saida', valorCentavos: 100, descricao: '', dataInicio: '2026-12-01', repeticao: { kind: 'unica' }, criadoEm: '' });

function repoLento(falhar = false) {
  const gravados: string[] = [];
  const repo: Repositorio = {
    carregar: async () => ({ lancamentos: [], tags: [], cartoes: [], config: null }),
    salvarLancamentos: async (ls) => {
      await new Promise((r) => setTimeout(r, 30));
      if (falhar) throw new Error('sem internet');
      gravados.push(...ls.map((l) => l.id));
    },
    excluirLancamento: async () => {},
    salvarTag: async () => {}, excluirTag: async () => {}, salvarCartao: async () => {}, excluirCartao: async () => {},
    salvarConfig: async () => {}, substituirTudo: async () => {},
  };
  return { repo, gravados };
}

describe('store: gravação otimista', () => {
  it('a tela atualiza na hora e as gravações saem em ordem', async () => {
    const { repo, gravados } = repoLento();
    await useStore.getState().iniciar(repo);
    const inicio = Date.now();
    await useStore.getState().salvarLancamento(lanc('a'));
    expect(Date.now() - inicio).toBeLessThan(20); // não esperou o servidor
    expect(useStore.getState().lancamentos.map((l) => l.id)).toEqual(['a']);
    await useStore.getState().salvarLancamento(lanc('b'));
    await vi.waitFor(() => expect(gravados).toEqual(['a', 'b']));
  });

  it('se o servidor falhar, desfaz e mostra o erro', async () => {
    const { repo } = repoLento(true);
    await useStore.getState().iniciar(repo);
    await useStore.getState().salvarLancamento(lanc('x'));
    expect(useStore.getState().lancamentos).toHaveLength(1);
    await vi.waitFor(() => expect(useStore.getState().erro).toContain('sem internet'));
    expect(useStore.getState().lancamentos).toHaveLength(0);
  });
});
