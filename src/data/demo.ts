import type { Config, Lancamento, Tag } from '../core/types';
import { mesDe, somarMeses } from '../core/dates';

/** Dados fictícios para o modo demo e para o portfólio. */
/** previsão de diário da demo: R$ 600/mês (uns R$ 20 por dia) */
export const PREVISAO_DEMO: NonNullable<Config['previsao']> = {
  divisor: 'mes',
  itens: [
    { id: 'demo-lazer', descricao: 'lazer e lanches', valorCentavos: 36000 },
    { id: 'demo-gasolina', descricao: 'gasolina', valorCentavos: 24000 },
  ],
};

export function dadosDemo(hojeISO: string, novoId: () => string): { config: Config; lancamentos: Lancamento[]; tags: Tag[] } {
  const mes = mesDe(hojeISO);
  const d = (dia: number, mais = 0) => somarMeses(`${mes}-${String(dia).padStart(2, '0')}`, mais);
  const criadoEm = new Date().toISOString();
  const tags: Tag[] = [
    { id: novoId(), nome: 'moradia', cor: '#3b82f6', ignorar: [], criadoEm },
    { id: novoId(), nome: 'mercado', cor: '#10b981', ignorar: [], criadoEm },
    { id: novoId(), nome: 'assinaturas', cor: '#8b5cf6', ignorar: [], criadoEm },
    { id: novoId(), nome: 'tecnologia', cor: '#f97316', ignorar: [], criadoEm },
  ];
  const [moradia, mercado, assinaturas, tecnologia] = tags.map((t) => [t.id]);
  const l = (p: Omit<Lancamento, 'id' | 'criadoEm'>): Lancamento => ({ id: novoId(), criadoEm, ...p });
  return {
    tags,
    config: { saldoInicialCentavos: 120000, dataSaldoInicial: `${mes}-01`, limiteSaldoBaixoCentavos: 50000, limiteSaldoAltoCentavos: 300000, previsao: PREVISAO_DEMO },
    lancamentos: [
      l({ tipo: 'entrada', valorCentavos: 200000, descricao: 'salário (adiantamento)', dataInicio: d(15), repeticao: { kind: 'mensal' } }),
      l({ tipo: 'entrada', valorCentavos: 250000, descricao: 'salário', dataInicio: d(30), repeticao: { kind: 'mensal' } }),
      l({ tipo: 'saida', valorCentavos: 120000, descricao: 'aluguel', dataInicio: d(16), repeticao: { kind: 'mensal' }, tags: moradia }),
      l({ tipo: 'saida', valorCentavos: 12990, descricao: 'internet + celular', dataInicio: d(10), repeticao: { kind: 'mensal' }, tags: assinaturas }),
      l({ tipo: 'saida', valorCentavos: 8990, descricao: 'academia', dataInicio: d(12), repeticao: { kind: 'mensal' }, tags: assinaturas }),
      l({ tipo: 'cartao', valorCentavos: 130000, descricao: 'fatura do cartão', dataInicio: d(15), repeticao: { kind: 'mensal' } }),
      l({ tipo: 'cartao', valorCentavos: 350000, descricao: 'notebook', dataInicio: d(15), repeticao: { kind: 'parcelada', parcelas: 10 }, tags: tecnologia }),
      l({ tipo: 'economia', valorCentavos: 80000, descricao: 'reserva de emergência', dataInicio: d(30, 1), repeticao: { kind: 'mensal' } }),
      l({ tipo: 'diario', valorCentavos: 4500, descricao: 'mercado', dataInicio: d(8), repeticao: { kind: 'semanal' }, tags: mercado }),
    ],
  };
}
