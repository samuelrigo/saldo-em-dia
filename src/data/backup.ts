import type { Cartao, Config, Lancamento, Tag, Tipo } from '../core/types';
import { TIPOS } from '../core/types';
import { parseValor } from '../core/money';

export interface Backup {
  /** 'saldo-diario' = backups feitos antes da troca de nome; ainda são aceitos */
  app: 'finance-app' | 'saldo-diario';
  versao: 1;
  exportadoEm: string;
  config: Config;
  lancamentos: Lancamento[];
  tags?: Tag[];
  cartoes?: Cartao[];
}

export function gerarBackup(config: Config, lancamentos: Lancamento[], tags: Tag[] = [], cartoes: Cartao[] = []): Backup {
  return { app: 'finance-app', versao: 1, exportadoEm: new Date().toISOString(), config, lancamentos, tags, cartoes };
}

const ehData = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function lerBackup(texto: string): Backup {
  const b = JSON.parse(texto);
  if ((b?.app !== 'finance-app' && b?.app !== 'saldo-diario') || b.versao !== 1) throw new Error('arquivo não é um backup do finance app.');
  if (!Array.isArray(b.lancamentos) || !b.config) throw new Error('backup incompleto.');
  if (b.tags !== undefined && !Array.isArray(b.tags)) throw new Error('tags inválidas no backup.');
  if (b.cartoes !== undefined && !Array.isArray(b.cartoes)) throw new Error('cartões inválidos no backup.');
  const REPS = ['unica', 'mensal', 'semanal', 'diaria', 'parcelada'];
  for (const l of b.lancamentos) {
    if (!REPS.includes(l.repeticao?.kind)) throw new Error('repetição desconhecida no backup.');
    if (!TIPOS.includes(l.tipo) || !Number.isInteger(l.valorCentavos) || !ehData(l.dataInicio)) {
      throw new Error(`lançamento inválido no backup: ${JSON.stringify(l).slice(0, 80)}`);
    }
  }
  return b as Backup;
}

/**
 * CSV simples, separado por ';' (padrão do Excel em pt-BR):
 * data;tipo;valor;descricao   ex.: 18/12/2026;cartao;2.401,30;Fatura Nubank
 * Datas em DD/MM/AAAA ou AAAA-MM-DD. Lançamentos importados são únicos (não recorrentes).
 */
export function lerCSV(texto: string, novoId: () => string): { lancamentos: Lancamento[]; erros: string[] } {
  const lancamentos: Lancamento[] = [];
  const erros: string[] = [];
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim());
  linhas.forEach((linha, i) => {
    const [dataTxt, tipoTxt, valorTxt, ...desc] = linha.split(';').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (i === 0 && /data/i.test(dataTxt)) return; // cabeçalho
    const br = dataTxt?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const data = br ? `${br[3]}-${br[2]}-${br[1]}` : dataTxt;
    const tipo = normalizarTipo(tipoTxt);
    const valor = parseValor(valorTxt ?? '');
    if (!ehData(data) || !tipo || valor === null) {
      erros.push(`linha ${i + 1}: "${linha}"`);
      return;
    }
    lancamentos.push({
      id: novoId(), tipo, valorCentavos: Math.abs(valor), descricao: desc.join(';'),
      dataInicio: data, repeticao: { kind: 'unica' }, criadoEm: new Date().toISOString(),
    });
  });
  return { lancamentos, erros };
}

function normalizarTipo(t = ''): Tipo | null {
  const s = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const mapa: Record<string, Tipo> = {
    entrada: 'entrada', entradas: 'entrada', saida: 'saida', saidas: 'saida',
    diario: 'diario', diarios: 'diario', economia: 'economia', economias: 'economia',
    cartao: 'cartao',
  };
  return mapa[s] ?? null;
}

export function baixarArquivo(nome: string, conteudo: string, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
