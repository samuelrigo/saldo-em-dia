import type { Cartao, Config, Lancamento, Tag } from '../core/types';

export interface Dados {
  lancamentos: Lancamento[];
  tags: Tag[];
  cartoes: Cartao[];
  config: Config | null;
}

/** Onde os dados moram: no navegador (IndexedDB) ou no Supabase. */
export interface Repositorio {
  carregar(): Promise<Dados>;
  salvarLancamentos(ls: Lancamento[]): Promise<void>;
  excluirLancamento(id: string): Promise<void>;
  salvarTag(t: Tag): Promise<void>;
  excluirTag(id: string): Promise<void>;
  salvarCartao(c: Cartao): Promise<void>;
  excluirCartao(id: string): Promise<void>;
  salvarConfig(c: Config): Promise<void>;
  /** Apaga tudo do usuário e grava os dados informados (restaurar backup). */
  substituirTudo(d: Required<Dados>): Promise<void>;
}
