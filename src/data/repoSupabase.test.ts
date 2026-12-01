import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { repoSupabase } from './repoSupabase';
import type { Lancamento } from '../core/types';

/** Imitação mínima do cliente do Supabase: guarda as linhas em memória e registra as chamadas. */
function fakeSupabase() {
  const tabelas: Record<string, Record<string, { dados: unknown; user_id: string }>> = { lancamentos: {}, tags: {}, cartoes: {}, config: {} };
  const chamadas: string[] = [];
  const from = (t: string) => ({
    select: () => {
      const linhas = Object.values(tabelas[t]).map((r) => ({ dados: r.dados }));
      const r = { data: linhas, error: null };
      return Object.assign(Promise.resolve(r), { limit: async (n: number) => ({ data: linhas.slice(0, n), error: null }) });
    },
    upsert: async (rows: { id?: string; user_id: string; dados: unknown } | { id?: string; user_id: string; dados: unknown }[], opts?: { onConflict?: string }) => {
      for (const r of Array.isArray(rows) ? rows : [rows]) {
        chamadas.push(`upsert ${t} ${r.user_id}${opts?.onConflict ? ` on ${opts.onConflict}` : ''}`);
        tabelas[t][r.id ?? r.user_id] = { dados: r.dados, user_id: r.user_id };
      }
      return { data: null, error: null };
    },
    delete: () => ({
      eq: async (_c: string, id: string) => (delete tabelas[t][id], { data: null, error: null }),
      neq: async () => ((tabelas[t] = {}), { data: null, error: null }),
    }),
  });
  return { sb: { from } as unknown as SupabaseClient, tabelas, chamadas };
}

const lanc = (id: string): Lancamento => ({ id, tipo: 'saida', valorCentavos: 100, descricao: '', dataInicio: '2026-12-01', repeticao: { kind: 'unica' }, criadoEm: '' });

describe('repoSupabase', () => {
  it('grava com o user_id do usuário logado e lê de volta', async () => {
    const { sb, chamadas } = fakeSupabase();
    const repo = repoSupabase(sb, 'u1');
    await repo.salvarLancamentos([lanc('a'), lanc('b')]);
    await repo.salvarConfig({ saldoInicialCentavos: 1, dataSaldoInicial: '2026-12-01', limiteSaldoBaixoCentavos: 0 });
    const d = await repo.carregar();
    expect(d.lancamentos.map((l) => l.id)).toEqual(['a', 'b']);
    expect(d.config?.saldoInicialCentavos).toBe(1);
    expect(chamadas).toContain('upsert config u1 on user_id');
    expect(chamadas.filter((c) => c.startsWith('upsert lancamentos u1'))).toHaveLength(2);
  });

  it('excluir e substituir tudo', async () => {
    const { sb } = fakeSupabase();
    const repo = repoSupabase(sb, 'u1');
    await repo.salvarLancamentos([lanc('a'), lanc('b')]);
    await repo.excluirLancamento('a');
    expect((await repo.carregar()).lancamentos.map((l) => l.id)).toEqual(['b']);
    await repo.substituirTudo({ lancamentos: [lanc('c')], tags: [], cartoes: [], config: null });
    expect((await repo.carregar()).lancamentos.map((l) => l.id)).toEqual(['c']);
  });

  it('erro do servidor vira exceção', async () => {
    const sb = { from: () => ({ upsert: async () => ({ data: null, error: { message: 'permission denied' } }) }) } as unknown as SupabaseClient;
    await expect(repoSupabase(sb, 'u1').salvarLancamentos([lanc('a')])).rejects.toThrow('permission denied');
  });
});
