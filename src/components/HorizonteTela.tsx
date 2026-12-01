import type { Dia } from '../core/types';
import { formatar, formatarCompacto } from '../core/money';
import { dataBR, hoje, mesCurto, mesDe, parse } from '../core/dates';
import { COR_SALDO } from './SaldosTable';

interface Props {
  meses: string[];
  dias: Dia[];
  onDia: (data: string) => void;
}

/** Visão compacta: um mês por coluna, saldo de cada dia colorido, 12 meses lado a lado. */
export function HorizonteTela({ meses, dias, onDia }: Props) {
  const porData = new Map(dias.map((d) => [d.data, d]));
  const h = hoje();
  const mesHoje = mesDe(h);
  const linhas = Array.from({ length: 31 }, (_, i) => i + 1);
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="overflow-x-auto px-3 pb-4 sm:px-6">
      <table className="num w-full min-w-[1440px] border-separate md:min-w-[960px] border-spacing-0 text-[13px]">
        <thead>
          <tr>
            {meses.map((m) => (
              <th
                key={m}
                colSpan={2}
                className={`border-b border-zinc-300 px-2 py-1.5 text-center font-semibold dark:border-zinc-700 ${
                  m === mesHoje ? 'bg-zinc-200 text-zinc-900 dark:bg-zinc-200 dark:text-zinc-900' : 'bg-zinc-50 dark:bg-zinc-950'
                }`}
              >
                {mesCurto(m).replace(/\/20(\d\d)$/, '/$1')}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((n) => (
            <tr key={n}>
              {meses.map((m) => {
                const d = porData.get(`${m}-${pad(n)}`);
                if (!d) return <td key={m} colSpan={2} className="border-l border-zinc-200 dark:border-zinc-800" />;
                const ehHoje = d.data === h;
                return (
                  <td key={m} colSpan={2} className="border-l border-t border-zinc-200 p-0 dark:border-zinc-800">
                    <button
                      onClick={() => onDia(d.data)}
                      title={`${dataBR(d.data)}: ${formatar(d.saldoCentavos)}`}
                      className={`flex w-full items-stretch text-left transition hover:brightness-110 ${ehHoje ? 'outline outline-2 -outline-offset-2 outline-white' : ''}`}
                    >
                      <span className="w-7 shrink-0 bg-zinc-100 py-1 text-center text-zinc-500 dark:bg-zinc-900">{parse(d.data).d}</span>
                      <span className={`flex-1 py-1 pr-2 text-right font-medium ${COR_SALDO[d.status]}`}>
                        {d.status === 'vazio' ? '—' : formatarCompacto(d.saldoCentavos)}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-zinc-500">clique num dia para ver e editar os lançamentos. valores em reais (k = mil).</p>
    </div>
  );
}
