import type { SupabaseClient } from '@supabase/supabase-js';
import type { Cartao, Config, Lancamento, Tag } from '../core/types';
import type { Dados, Repositorio } from './repositorio';

/**
 * Cada tabela guarda o objeto inteiro em `dados` (jsonb). O `user_id` é preenchido
 * pelo próprio banco (default auth.uid()) e as políticas RLS garantem que cada
 * pessoa só lê e altera as próprias linhas.
 */
type Tabela = 'lancamentos' | 'tags' | 'cartoes';

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export function repoSupabase(sb: SupabaseClient, userId: string): Repositorio {
  const listar = async <T>(t: Tabela) => ((ok(await sb.from(t).select('dados')) ?? []) as { dados: T }[]).map((r) => r.dados);
  const gravar = async (t: Tabela, itens: { id: string }[]) => {
    if (itens.length) ok(await sb.from(t).upsert(itens.map((i) => ({ id: i.id, user_id: userId, dados: i }))));
  };
  const apagar = async (t: Tabela, id: string) => void ok(await sb.from(t).delete().eq('id', id));
  const apagarTudo = async (t: Tabela) => void ok(await sb.from(t).delete().neq('id', ''));

  return {
    async carregar(): Promise<Dados> {
      const [lancamentos, tags, cartoes, cfg] = await Promise.all([
        listar<Lancamento>('lancamentos'),
        listar<Tag>('tags'),
        listar<Cartao>('cartoes'),
        sb.from('config').select('dados').limit(1),
      ]);
      return { lancamentos, tags, cartoes, config: ((ok(cfg) ?? []) as { dados: Config }[])[0]?.dados ?? null };
    },
    salvarLancamentos: (ls) => gravar('lancamentos', ls),
    excluirLancamento: (id) => apagar('lancamentos', id),
    salvarTag: (t) => gravar('tags', [t]),
    excluirTag: (id) => apagar('tags', id),
    salvarCartao: (c) => gravar('cartoes', [c]),
    excluirCartao: (id) => apagar('cartoes', id),
    async salvarConfig(c) {
      ok(await sb.from('config').upsert({ user_id: userId, dados: c }, { onConflict: 'user_id' }));
    },
    async substituirTudo(d) {
      await Promise.all([apagarTudo('lancamentos'), apagarTudo('tags'), apagarTudo('cartoes')]);
      await Promise.all([gravar('lancamentos', d.lancamentos), gravar('tags', d.tags), gravar('cartoes', d.cartoes)]);
      if (d.config) await this.salvarConfig(d.config);
    },
  };
}
