export type Tipo = 'entrada' | 'saida' | 'diario' | 'economia' | 'cartao';

export const TIPOS: Tipo[] = ['entrada', 'saida', 'diario', 'economia', 'cartao'];

export const ROTULOS: Record<Tipo, string> = {
  entrada: 'entradas',
  saida: 'saídas',
  diario: 'diários',
  economia: 'economias',
  cartao: 'cartão',
};

export type Repeticao =
  | { kind: 'unica' }
  | { kind: 'mensal' | 'semanal' | 'diaria'; ate?: string } // 'AAAA-MM-DD'; sem 'ate' = sem fim
  | { kind: 'parcelada'; parcelas: number }; // valorCentavos = valor TOTAL, dividido entre as parcelas

export type ModoRepeticao = Repeticao['kind'];

export const REPETICOES: { kind: ModoRepeticao; titulo: string; descricao: string }[] = [
  { kind: 'mensal', titulo: 'mensalmente', descricao: 'repete o mesmo valor todo mês' },
  { kind: 'semanal', titulo: 'semanalmente', descricao: 'repete o mesmo valor toda semana' },
  { kind: 'diaria', titulo: 'diariamente', descricao: 'repete o mesmo valor todo dia' },
  { kind: 'parcelada', titulo: 'parcelado', descricao: 'divide o valor pelo número de parcelas (uma por mês)' },
  { kind: 'unica', titulo: 'não repete', descricao: 'só nesta data' },
];

export interface Lancamento {
  id: string;
  tipo: Tipo;
  valorCentavos: number; // inteiro positivo: 43700 = R$ 437,00
  descricao: string;
  dataInicio: string; // 'AAAA-MM-DD'
  repeticao: Repeticao;
  /** ids das tags do lançamento */
  tags?: string[];
  /** tipo 'cartao': cartão da compra; `dataInicio` passa a ser a data da COMPRA e cada ocorrência cai no vencimento da fatura */
  cartaoId?: string;
  /** data da ocorrência 'AAAA-MM-DD' -> valor só nela; null = pular essa ocorrência */
  excecoes?: Record<string, number | null>;
  criadoEm: string;
}

export interface Cartao {
  id: string;
  nome: string;
  diaFechamento: number; // 1 a 31: compras até este dia entram na fatura que fecha nele
  diaVencimento: number; // 1 a 31
  criadoEm: string;
}

export interface ItemPrevisao {
  id: string;
  descricao: string;
  valorCentavos: number; // valor por mês
}

/** Por quantos dias o total mensal é dividido: 'mes' = dias reais de cada mês. */
export type DivisorPrevisao = 'mes' | 30 | 31;

export interface PrevisaoDiario {
  itens: ItemPrevisao[];
  divisor: DivisorPrevisao;
  /** previsão trocada em dias específicos (ex.: 0 = "não vou gastar neste dia"), por data */
  ajustes?: Record<string, number>;
}

export interface Config {
  saldoInicialCentavos: number;
  dataSaldoInicial: string; // saldo no INÍCIO deste dia
  limiteSaldoBaixoCentavos: number;
  /** a partir deste saldo o dia fica verde-escuro; ausente = desligado */
  limiteSaldoAltoCentavos?: number;
  /** quanto já estava guardado (fora da conta) na data do saldo inicial */
  economiasIniciaisCentavos?: number;
  /** gastos do dia a dia previstos por mês, descontados dos dias futuros */
  previsao?: PrevisaoDiario;
}

/** Uma ocorrência concreta de um lançamento numa data. */
export interface Ocorrencia {
  lancamentoId: string;
  tipo: Tipo;
  data: string;
  valorCentavos: number;
  descricao: string;
  parcela?: { n: number; total: number };
  tags?: string[];
  /** compras no cartão: data real da compra (a `data` é o vencimento da fatura) */
  dataCompra?: string;
  cartaoId?: string;
}

/** 'vazio' = dia anterior à data do saldo inicial (ainda sem saldo conhecido) */
/** Partes do app em que as movimentações de uma tag podem ser ignoradas. */
export type AreaCalculo = 'saldos' | 'sobra' | 'economia' | 'custoDeVida' | 'diarioMedio';

export const AREAS: { area: AreaCalculo; nome: string; explicacao: string }[] = [
  { area: 'saldos', nome: 'saldo da conta', explicacao: 'desconta ou soma no saldo diário e no total guardado' },
  { area: 'sobra', nome: 'sobra do mês', explicacao: 'entra na conta de quanto sobrou' },
  { area: 'economia', nome: 'taxa de economia', explicacao: 'entra no percentual guardado' },
  { area: 'custoDeVida', nome: 'custo de vida', explicacao: 'entra no custo de vida do mês' },
  { area: 'diarioMedio', nome: 'diário médio', explicacao: 'entra na média de diários' },
];

export const CORES_TAG = [
  { nome: 'verde', hex: '#10b981' },
  { nome: 'azul', hex: '#3b82f6' },
  { nome: 'ciano', hex: '#06b6d4' },
  { nome: 'roxo', hex: '#8b5cf6' },
  { nome: 'rosa', hex: '#ec4899' },
  { nome: 'vermelho', hex: '#ef4444' },
  { nome: 'laranja', hex: '#f97316' },
  { nome: 'amarelo', hex: '#eab308' },
  { nome: 'cinza', hex: '#71717a' },
] as const;

export interface Tag {
  id: string;
  nome: string;
  cor: string; // hex de CORES_TAG
  /** áreas em que as movimentações com esta tag NÃO entram no cálculo */
  ignorar: AreaCalculo[];
  criadoEm: string;
}

/** Uma ocorrência é ignorada numa área se QUALQUER uma das suas tags ignora essa área. */
export function ignoraEm(o: Pick<Ocorrencia, 'tags'>, area: AreaCalculo, tags: Map<string, Tag>): boolean {
  return (o.tags ?? []).some((id) => tags.get(id)?.ignorar.includes(area));
}

export type StatusSaldo = 'alto' | 'ok' | 'baixo' | 'negativo' | 'vazio';

export interface Dia {
  data: string;
  totais: Record<Tipo, number>;
  /** saldo da conta: já desconta o que foi para as economias */
  saldoCentavos: number;
  /** total guardado acumulado até o fim do dia, contado à parte do saldo */
  guardadoCentavos: number;
  /** previsão de diário descontada neste dia (já abatidos os diários lançados) */
  previsaoCentavos: number;
  /** a previsão deste dia foi trocada à mão (valor em ajustes) */
  previsaoAjustada?: boolean;
  status: StatusSaldo;
  ocorrencias: Ocorrencia[];
}
