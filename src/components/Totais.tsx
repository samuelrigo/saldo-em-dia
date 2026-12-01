import { useState } from 'react';
import type { Dia, Tag, Tipo } from '../core/types';
import { ROTULOS, TIPOS } from '../core/types';
import { resumoDoMes } from '../core/resumo';
import { formatar } from '../core/money';
import { dataBR, nomeMes } from '../core/dates';
import { Icone, IconePrevisao } from './ui';

interface Props {
  mes: string;
  dias: Dia[];
  tags: Tag[];
}

const pct = (x: number) => `${(x * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

function Formula({ partes }: { partes: (Tipo | string)[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1 text-xs text-zinc-500">
      {partes.map((p, i) => (p === 'previsao' ? <IconePrevisao key={i} /> : (TIPOS as string[]).includes(p) ? <Icone key={i} tipo={p as Tipo} /> : <span key={i}>{p}</span>))}
    </span>
  );
}

function Card({ titulo, formula, valor, nota, tom = 'neutro', children }: {
  titulo: string;
  formula: React.ReactNode;
  valor: string;
  nota: string;
  tom?: 'bom' | 'ruim' | 'neutro';
  children?: React.ReactNode;
}) {
  const cor = tom === 'bom' ? 'text-teal-600 dark:text-teal-400' : tom === 'ruim' ? 'text-red-600 dark:text-red-400' : '';
  return (
    <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold">{titulo}</h3>
        {formula}
      </div>
      <p className={`num mt-3 text-2xl font-bold ${cor}`}>{valor}</p>
      {children}
      <p className="mt-1 text-xs text-zinc-500">{nota}</p>
    </div>
  );
}

export function Totais({ mes, dias, tags }: Props) {
  const r = resumoDoMes(dias, tags);
  const [aberto, setAberto] = useState<Tipo | null>(null);
  const t = r.totais;

  // Para onde foi o que entrou: custo de vida, economias e sobra (ou falta)
  const base = Math.max(t.entrada, r.custoDeVida + t.economia, 1);
  const barras = [
    { nome: 'custo de vida', valor: r.custoDeVida, cor: 'bg-red-500' },
    { nome: 'economias', valor: t.economia, cor: 'bg-lime-500' },
    { nome: 'sobra', valor: Math.max(r.sobra, 0), cor: 'bg-teal-500' },
  ];

  return (
    <section className="mx-auto max-w-3xl space-y-6 px-3 sm:px-6">
      <h2 className="text-base font-semibold">totais de {nomeMes(mes)}</h2>

      {dias.length > 0 && dias.at(-1)!.status !== 'vazio' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-lime-500/50 bg-lime-500/10 px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Icone tipo="economia" /> total guardado no fim do mês
          </span>
          <span className="num text-right">
            <strong className="text-xl text-lime-600 dark:text-lime-400">{formatar(dias.at(-1)!.guardadoCentavos)}</strong>
            <span className="block text-xs text-zinc-500">separado do saldo da conta · {t.economia ? `+${formatar(t.economia)} neste mês` : 'nada guardado neste mês'}</span>
          </span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Card
          titulo="sobra do mês"
          formula={<Formula partes={['entrada', '−', 'saida', '−', 'diario', '−', 'economia', '−', 'cartao', ...(r.previsao ? ['−', 'previsao'] : [])]} />}
          valor={formatar(r.sobra)}
          nota={r.sobra > 0 ? 'sobrou dinheiro depois de guardar' : r.sobra < 0 ? 'faltou dinheiro: gastou e guardou mais do que entrou' : 'fechou no zero'}
          tom={r.sobra >= 0 ? 'bom' : 'ruim'}
        />
        <Card
          titulo="taxa de economia"
          formula={<Formula partes={['economia', '÷', 'entrada']} />}
          valor={r.taxaEconomia === null ? '—' : pct(r.taxaEconomia)}
          nota={r.taxaEconomia === null ? 'nenhuma entrada no mês' : r.economiasTaxa ? `${formatar(r.economiasTaxa)} guardados` : 'nada guardado ainda'}
          tom={r.taxaEconomia ? 'bom' : 'neutro'}
        >
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-lime-500" style={{ width: `${Math.min(100, (r.taxaEconomia ?? 0) * 100)}%` }} />
          </div>
        </Card>
        <Card
          titulo="custo de vida"
          formula={<Formula partes={['saida', '+', 'diario', '+', 'cartao', ...(r.previsao ? ['+', 'previsao'] : [])]} />}
          valor={formatar(r.custoDeVida)}
          nota={
            r.entradasCustoDeVida === 0
              ? 'sem entradas para comparar'
              : r.custoDeVida <= r.entradasCustoDeVida
                ? `dentro da renda: ${pct(r.custoDeVida / r.entradasCustoDeVida)} do que entrou`
                : `acima da renda em ${formatar(r.custoDeVida - r.entradasCustoDeVida)}`
          }
          tom={r.entradasCustoDeVida && r.custoDeVida > r.entradasCustoDeVida ? 'ruim' : 'neutro'}
        />
        <Card
          titulo="diário médio"
          formula={<Formula partes={['diario', '÷', 'dias']} />}
          valor={formatar(r.diarioMedio)}
          nota={`${formatar(r.diariosMedia)} em diários ÷ ${r.diasNoMes} dias${r.previsao ? ` · previsão ${formatar(Math.round(r.previsao / r.diasComPrevisao))}/dia` : ''}`}
        />
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">para onde foi o que entrou</h3>
        <div className="flex h-4 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          {barras.map((b) => b.valor > 0 && (
            <div key={b.nome} className={b.cor} style={{ width: `${(b.valor / base) * 100}%` }} title={`${b.nome}: ${formatar(b.valor)}`} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          {barras.map((b) => (
            <span key={b.nome} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-sm ${b.cor}`} /> {b.nome} <span className="num text-zinc-900 dark:text-zinc-100">{formatar(b.valor)}</span>
            </span>
          ))}
          {r.sobra < 0 && <span className="text-red-500">faltaram {formatar(-r.sobra)}</span>}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">movimentações do mês</h3>
        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {TIPOS.map((tipo) => {
            const itens = r.ocorrencias.filter((o) => o.tipo === tipo);
            const expandido = aberto === tipo;
            return (
              <li key={tipo}>
                <button
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  onClick={() => setAberto(expandido ? null : tipo)}
                  aria-expanded={expandido}
                  disabled={!itens.length}
                >
                  <Icone tipo={tipo} apagado={!t[tipo]} />
                  <span className="flex-1 text-sm font-medium">{ROTULOS[tipo]}</span>
                  <span className="hidden text-xs text-zinc-500 sm:inline">{itens.length ? `${itens.length} lançamento${itens.length > 1 ? 's' : ''}` : ''}</span>
                  <span className="num w-28 text-right text-sm">{formatar(t[tipo])}</span>
                  <span className="w-3 text-zinc-400">{itens.length ? (expandido ? '▴' : '▾') : ''}</span>
                </button>
                {expandido && (
                  <ul className="bg-zinc-100/60 px-4 py-2 dark:bg-zinc-900/60">
                    {itens.map((o) => (
                      <li key={`${o.lancamentoId}-${o.data}`} className="flex items-center gap-3 py-1.5 text-sm">
                        <span className="num w-20 text-xs text-zinc-500">{dataBR(o.data).slice(0, 5)}</span>
                        <span className="flex-1 truncate">
                          {o.descricao || ROTULOS[o.tipo]}
                          {o.parcela && <span className="text-xs text-zinc-500"> · {o.parcela.n}/{o.parcela.total}</span>}
                        </span>
                        <span className="num">{formatar(o.valorCentavos)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          {r.previsao > 0 && (
            <li className="flex items-center gap-3 px-4 py-3">
              <IconePrevisao />
              <span className="flex-1 text-sm font-medium">previsão de diário</span>
              <span className="hidden text-xs text-zinc-500 sm:inline">{r.diasComPrevisao} dia{r.diasComPrevisao > 1 ? "s" : ""} × {formatar(Math.round(r.previsao / r.diasComPrevisao))}</span>
              <span className="num w-28 text-right text-sm">{formatar(r.previsao)}</span>
              <span className="w-3" />
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}
