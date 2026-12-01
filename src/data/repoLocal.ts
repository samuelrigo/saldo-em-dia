import type { Repositorio } from './repositorio';
import { db, salvarConfig } from './db';

/** Dados só neste navegador (modo demo e uso sem servidor). */
export const repoLocal: Repositorio = {
  async carregar() {
    const [lancamentos, tags, cartoes, config] = await Promise.all([
      db.lancamentos.toArray(),
      db.tags.toArray(),
      db.cartoes.toArray(),
      db.config.get('config').then((r) => {
        if (!r) return null;
        const { id: _id, ...cfg } = r;
        void _id;
        return cfg;
      }),
    ]);
    return { lancamentos, tags, cartoes, config };
  },
  salvarLancamentos: async (ls) => void (await db.lancamentos.bulkPut(ls)),
  excluirLancamento: (id) => db.lancamentos.delete(id),
  salvarTag: async (t) => void (await db.tags.put(t)),
  excluirTag: (id) => db.tags.delete(id),
  salvarCartao: async (c) => void (await db.cartoes.put(c)),
  excluirCartao: (id) => db.cartoes.delete(id),
  salvarConfig: (c) => salvarConfig(c),
  async substituirTudo(d) {
    await db.transaction('rw', [db.lancamentos, db.config, db.tags, db.cartoes], async () => {
      await Promise.all([db.lancamentos.clear(), db.tags.clear(), db.cartoes.clear()]);
      await db.lancamentos.bulkPut(d.lancamentos);
      await db.tags.bulkPut(d.tags);
      await db.cartoes.bulkPut(d.cartoes);
      if (d.config) await salvarConfig(d.config);
    });
  },
};
