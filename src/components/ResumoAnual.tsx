import type { Dia } from '../core/types';
import { formatar } from '../core/money';
import { mesCurto, mesDe } from '../core/dates';

interface Props {
  dias: Dia[];
  mesAtual: string;
  onMes: (mes: string) => void;
}

/** Faixa com os 12 meses: saldo final e menor saldo de cada mês. */
export function ResumoAnual({ dias, mesAtual, onMes }: Props) {
  const porMes = new Map<string, Dia[]>();
  for (const d of dias) {
    const m = mesDe(d.data);
    const l = porMes.get(m);
    if (l) l.push(d);
    else porMes.set(m, [d]);
  }
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {[...porMes].map(([mes, ds]) => {
        const conhecidos = ds.filter((d) => d.status !== 'vazio');
        const vazio = conhecidos.length === 0;
        const final = ds.at(-1)!.saldoCentavos;
        const min = vazio ? 0 : Math.min(...conhecidos.map((d) => d.saldoCentavos));
        const negativos = ds.filter((d) => d.status === 'negativo').length;
        const cor = vazio
          ? 'border-zinc-300 opacity-50 dark:border-zinc-800'
          : negativos
            ? 'border-red-500/70 bg-red-500/10'
            : ds.some((d) => d.status === 'baixo')
              ? 'border-amber-500/70 bg-amber-500/10'
              : 'border-teal-500/50 bg-teal-500/5';
        return (
          <button
            key={mes}
            onClick={() => onMes(mes)}
            className={`rounded-lg border px-2 py-1.5 text-left transition hover:brightness-125 ${cor} ${mes === mesAtual ? 'ring-2 ring-violet-500' : ''}`}
          >
            <div className="text-xs text-zinc-500">{mesCurto(mes)}</div>
            <div className="num text-sm font-semibold">{vazio ? '—' : formatar(final)}</div>
            {!vazio && <div className="num text-[11px] text-lime-600 dark:text-lime-400">guardado {formatar(ds.at(-1)!.guardadoCentavos)}</div>}
            <div className="num text-[11px] text-zinc-500">{vazio ? 'sem saldo ainda' : negativos ? `${negativos} dia(s) negativo` : `mín. ${formatar(min)}`}</div>
          </button>
        );
      })}
    </div>
  );
}
