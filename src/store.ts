import { create } from 'zustand';
import type { Cartao, Config, Lancamento, Tag } from './core/types';
import type { Repositorio } from './data/repositorio';
import { repoLocal } from './data/repoLocal';
import { PREVISAO_DEMO, dadosDemo } from './data/demo';
import { hoje, mesDe } from './core/dates';

export const novoId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const CONFIG_PADRAO = (): Config => ({
  saldoInicialCentavos: 0,
  dataSaldoInicial: `${mesDe(hoje())}-01`,
  limiteSaldoBaixoCentavos: 50000,
  limiteSaldoAltoCentavos: 300000,
});

interface Estado {
  pronto: boolean;
  erro: string | null;
  lancamentos: Lancamento[];
  tags: Tag[];
  cartoes: Cartao[];
  config: Config;
  iniciar: (repo?: Repositorio) => Promise<void>;
  limpar: () => void;
  fecharErro: () => void;
  salvarLancamento: (l: Lancamento) => Promise<void>;
  excluirLancamento: (id: string) => Promise<void>;
  salvarConfig: (c: Config) => Promise<void>;
  substituirTudo: (c: Config, ls: Lancamento[], tags?: Tag[], cartoes?: Cartao[]) => Promise<void>;
  salvarCartao: (c: Cartao) => Promise<void>;
  excluirCartao: (id: string) => Promise<void>;
  salvarTag: (t: Tag) => Promise<void>;
  excluirTag: (id: string) => Promise<void>;
  adicionarVarios: (ls: Lancamento[]) => Promise<void>;
}

let repo: Repositorio = repoLocal;
/** Fila de gravações pendentes, para não embaralhar a ordem. */
let fila: Promise<void> = Promise.resolve();

export const useStore = create<Estado>((set, get) => {
  /**
   * Atualização otimista: a tela muda na hora e a gravação vai para uma fila
   * (uma de cada vez, na ordem). Se o servidor recusar, a tela volta ao que era
   * e aparece o aviso de erro.
   */
  const gravar = (acao: (r: Repositorio) => Promise<void>, depois: () => void): Promise<void> => {
    const { lancamentos, tags, cartoes, config } = get();
    const r = repo; // grava sempre no repositório de quem fez a alteração
    depois();
    fila = fila
      .then(() => acao(r))
      .catch((e) => {
        set({ lancamentos, tags, cartoes, config, erro: `não foi possível salvar: ${(e as Error).message}. a alteração foi desfeita.` });
      });
    return Promise.resolve();
  };

  return {
    pronto: false,
    erro: null,
    lancamentos: [],
    tags: [],
    cartoes: [],
    config: CONFIG_PADRAO(),

    iniciar: async (novoRepo) => {
      if (novoRepo) repo = novoRepo;
      set({ pronto: false, erro: null });
      try {
        let d = await repo.carregar();
        if (import.meta.env.MODE === 'demo' && d.lancamentos.length === 0) {
          const demo = dadosDemo(hoje(), novoId);
          await repo.substituirTudo({ ...demo, cartoes: [] });
          d = { ...demo, cartoes: [] };
        } else if (import.meta.env.MODE === 'demo' && d.config && !d.config.previsao) {
          // demos antigas, de antes da previsão de diário: ganham a previsão de exemplo
          d = { ...d, config: { ...d.config, previsao: PREVISAO_DEMO } };
          await repo.salvarConfig(d.config!);
        }
        set({ pronto: true, lancamentos: d.lancamentos, tags: d.tags, cartoes: d.cartoes, config: d.config ?? CONFIG_PADRAO() });
      } catch (e) {
        set({ pronto: true, erro: `não foi possível carregar seus dados: ${(e as Error).message}` });
      }
    },

    limpar: () => set({ pronto: false, lancamentos: [], tags: [], cartoes: [], config: CONFIG_PADRAO(), erro: null }),
    fecharErro: () => set({ erro: null }),

    salvarLancamento: (l) =>
      gravar((r) => r.salvarLancamentos([l]), () => set({ lancamentos: [...get().lancamentos.filter((x) => x.id !== l.id), l] })),

    excluirLancamento: (id) =>
      gravar((r) => r.excluirLancamento(id), () => set({ lancamentos: get().lancamentos.filter((x) => x.id !== id) })),

    salvarConfig: (c) => gravar((r) => r.salvarConfig(c), () => set({ config: c })),

    substituirTudo: (c, ls, tags = [], cartoes = []) =>
      gravar((r) => r.substituirTudo({ config: c, lancamentos: ls, tags, cartoes }), () => set({ config: c, lancamentos: ls, tags, cartoes })),

    salvarCartao: (c) => gravar((r) => r.salvarCartao(c), () => set({ cartoes: [...get().cartoes.filter((x) => x.id !== c.id), c] })),

    excluirCartao: (id) => {
      // as compras desse cartão passam a cair na própria data da compra
      const afetados = get()
        .lancamentos.filter((l) => l.cartaoId === id)
        .map(({ cartaoId: _c, ...l }) => (void _c, l));
      return gravar(
        async (r) => {
          await r.salvarLancamentos(afetados);
          await r.excluirCartao(id);
        },
        () => {
          const porId = new Map(afetados.map((l) => [l.id, l]));
          set({ cartoes: get().cartoes.filter((c) => c.id !== id), lancamentos: get().lancamentos.map((l) => porId.get(l.id) ?? l) });
        },
      );
    },

    salvarTag: (t) => gravar((r) => r.salvarTag(t), () => set({ tags: [...get().tags.filter((x) => x.id !== t.id), t] })),

    excluirTag: (id) => {
      // tira a tag dos lançamentos que a usavam
      const afetados = get()
        .lancamentos.filter((l) => l.tags?.includes(id))
        .map((l) => ({ ...l, tags: l.tags!.filter((x) => x !== id) }));
      return gravar(
        async (r) => {
          await r.salvarLancamentos(afetados);
          await r.excluirTag(id);
        },
        () => {
          const porId = new Map(afetados.map((l) => [l.id, l]));
          set({ tags: get().tags.filter((t) => t.id !== id), lancamentos: get().lancamentos.map((l) => porId.get(l.id) ?? l) });
        },
      );
    },

    adicionarVarios: (ls) => gravar((r) => r.salvarLancamentos(ls), () => set({ lancamentos: [...get().lancamentos, ...ls] })),
  };
});
