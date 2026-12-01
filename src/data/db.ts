import Dexie, { type EntityTable } from 'dexie';
import type { Cartao, Config, Lancamento, Tag } from '../core/types';

interface ConfigRow extends Config {
  id: 'config';
}

export class SaldoDB extends Dexie {
  lancamentos!: EntityTable<Lancamento, 'id'>;
  config!: EntityTable<ConfigRow, 'id'>;
  tags!: EntityTable<Tag, 'id'>;
  cartoes!: EntityTable<Cartao, 'id'>;

  constructor(nome = 'saldo-diario') {
    super(nome);
    this.version(1).stores({
      lancamentos: 'id, tipo, dataInicio',
      config: 'id',
    });
    this.version(2).stores({ tags: 'id' });
    this.version(3).stores({ cartoes: 'id' });
  }
}

export const db = new SaldoDB(import.meta.env.MODE === 'demo' ? 'saldo-diario-demo' : 'saldo-diario');

export async function carregarConfig(padrao: Config): Promise<Config> {
  const row = await db.config.get('config');
  if (!row) return padrao;
  const { id: _id, ...cfg } = row;
  void _id;
  return cfg;
}

export async function salvarConfig(cfg: Config) {
  await db.config.put({ id: 'config', ...cfg });
}
