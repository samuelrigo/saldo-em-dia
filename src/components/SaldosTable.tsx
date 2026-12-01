import type { Dia, StatusSaldo, Tipo } from '../core/types';
import { ROTULOS, TIPOS } from '../core/types';
import { formatar } from '../core/money';
import { ajustarPrevisao, previsaoPadrao, totaisDoPeriodo } from '../core/projetar';
import { useStore } from '../store';
import { dataBR, hoje, nomeMes, parse } from '../core/dates';
import { Icone, IconePrevisao } from './ui';

const SINGULAR: Record<Tipo, string> = { entrada: 'entrada', saida: 'saída', diario: 'diário', economia: 'economia', cartao: 'cartão' };

export const COR_SALDO: Record<StatusSaldo, string> = {
  alto: 'bg-[#047857] text-white',
  ok: 'bg-[#0d9488] text-white',
  baixo: 'bg-[#a16207] text-white',
  negativo: 'bg-[#b91c1c] text-white',
  vazio: 'text-zinc-300 dark:text-zinc-700',
};

interface Props {
  mes: string;
  dias: Dia[];
  onDia: (d: Dia) => void;
  onAdicionar: (data: string, tipo: Tipo) => void;
  /** mês selecionado: os outros ficam esmaecidos */
  ativo?: boolean;
}

export function SaldosTable({ mes, dias, onDia, onAdicionar, ativo = true }: Props) {
  const totais = totaisDoPeriodo(dias);
  const h = hoje();
  const config = useStore((s) => s.config);
  const salvarConfig = useStore((s) => s.salvarConfig);
  // "apagar" a previsão de um dia (não vou gastar) ou voltar ao padrão, como apagar a célula numa planilha
  const ajustar = (data: string, valor: number | null) => salvarConfig(ajustarPrevisao(config, data, data, valor, h));
  const fimDoMes = dias.at(-1);
  const previsaoMes = dias.reduce((soma, d) => soma + d.previsaoCentavos, 0);
  return (
    <section id={`mes-${mes}`} className={`w-[880px] shrink-0 transition-opacity duration-300 ${ativo ? '' : 'opacity-50 hover:opacity-100'}`}>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className={`sticky left-0 text-base font-semibold ${ativo ? 'text-violet-600 dark:text-violet-400' : ''}`}>{nomeMes(mes)}</h2>
        {fimDoMes && fimDoMes.status !== 'vazio' && (
          <span className="num flex items-center gap-1.5 text-sm text-zinc-500" title="total guardado no fim do mês, separado do saldo da conta">
            <Icone tipo="economia" /> guardado <strong className="text-lime-600 dark:text-lime-400">{formatar(fimDoMes.guardadoCentavos)}</strong>
            {totais.economia > 0 && <span className="text-xs">(+{formatar(totais.economia)} no mês)</span>}
          </span>
        )}
      </div>
      <div className="overflow-clip rounded-xl border border-zinc-200 dark:border-zinc-800">
        {/* larguras fixas: as colunas ficam iguais em todos os meses, independente dos valores */}
        <table className="num w-full table-fixed border-collapse text-sm">
          <colgroup>
            <col className="w-11" />
            {TIPOS.map((t) => <col key={t} className="w-[136px]" />)}
            <col />
          </colgroup>
          <thead className="bg-zinc-100 dark:bg-zinc-900">
            <tr>
              <th className="sticky left-0 z-10 bg-zinc-100 px-2 py-2 text-center font-semibold dark:bg-zinc-900">dia</th>
              {TIPOS.map((t) => (
                <th key={t} className="border-l border-zinc-200 px-2.5 py-2 font-semibold dark:border-zinc-800">
                  <span className="flex items-center justify-between gap-2"><Icone tipo={t} /> {ROTULOS[t].toLowerCase()}</span>
                </th>
              ))}
              <th className="px-3 py-2 text-right font-semibold">saldo</th>
            </tr>
          </thead>
          <tbody>
            {dias.map((d) => {
              const ehHoje = d.data === h;
              return (
                <tr
                  key={d.data}
                  onClick={() => onDia(d)}
                  className={`cursor-pointer border-t border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800/70 dark:hover:bg-zinc-900 ${ehHoje ? 'outline outline-2 -outline-offset-2 outline-violet-500' : ''}`}
                >
                  <td className="sticky left-0 z-10 bg-zinc-50 px-2 py-1.5 text-center text-zinc-500 dark:bg-zinc-950">{parse(d.data).d}</td>
                  {TIPOS.map((t: Tipo) => {
                    const valor = d.totais[t];
                    // na coluna de diários, a previsão ocupa o dia quando não há diário lançado
                    const prev = t === 'diario' ? d.previsaoCentavos : 0;
                    const soPrevisao = !valor && prev > 0;
                    const zerado = t === 'diario' && !valor && !prev && !!d.previsaoAjustada;
                    const editavel = t === 'diario' && d.data >= h && (prev > 0 || !!d.previsaoAjustada);
                    return (
                    <td key={t} className={`group/cel relative overflow-hidden border-l border-zinc-200 px-2.5 py-1.5 dark:border-zinc-800/70 ${valor ? '' : soPrevisao ? `text-pink-600/80 dark:text-pink-400/80 ${d.previsaoAjustada ? 'italic' : ''}` : zerado ? 'text-pink-600/40 line-through dark:text-pink-400/40' : 'text-zinc-300 dark:text-zinc-700'}`}>
                      {editavel && (
                        <button
                          type="button"
                          className="absolute right-0.5 top-0.5 z-[1] hidden h-4 w-4 items-center justify-center rounded-full bg-zinc-200 text-[11px] leading-none text-zinc-700 no-underline hover:bg-pink-500 hover:text-white group-hover/cel:flex dark:bg-zinc-700 dark:text-zinc-200"
                          title={prev > 0 ? 'não vou gastar neste dia (zerar a previsão)' : 'voltar à previsão padrão'}
                          aria-label={prev > 0 ? `zerar a previsão de ${dataBR(d.data)}` : `voltar a previsão de ${dataBR(d.data)} ao padrão`}
                          onClick={(e) => {
                            e.stopPropagation();
                            ajustar(d.data, prev > 0 ? 0 : null);
                          }}
                        >
                          {prev > 0 ? '×' : '↺'}
                        </button>
                      )}
                      <span className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          className="group/ic -m-1 cursor-pointer rounded-full p-1 outline-none transition hover:scale-125 focus-visible:ring-2 focus-visible:ring-violet-500"
                          title={`adicionar ${SINGULAR[t]} em ${dataBR(d.data)}`}
                          aria-label={`adicionar ${SINGULAR[t]} em ${dataBR(d.data)}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAdicionar(d.data, t);
                          }}
                        >
                          <span className="group-hover/ic:hidden group-focus-visible/ic:hidden">
                            {soPrevisao || zerado ? <IconePrevisao apagado={zerado} /> : <Icone tipo={t} apagado={!valor} />}
                          </span>
                          <span className="hidden group-hover/ic:block group-focus-visible/ic:block"><Icone tipo={t} mais /></span>
                        </button>
                        <span className="min-w-0 truncate whitespace-nowrap text-right leading-tight" title={prev ? `previsão de diário: ${formatar(prev)}` : zerado ? 'previsão zerada: não vai gastar neste dia' : formatar(valor)}>
                          {formatar(soPrevisao ? prev : zerado ? previsaoPadrao(config, d.data) : valor)}
                          {valor > 0 && prev > 0 && <span className="block truncate text-[11px] text-pink-600/80 dark:text-pink-400/80">+{formatar(prev)} previsto</span>}
                        </span>
                      </span>
                    </td>
                    );
                  })}
                  <td className={`whitespace-nowrap px-3 py-1.5 text-right font-medium ${COR_SALDO[d.status]}`}>{formatar(d.saldoCentavos)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-zinc-100 font-semibold dark:bg-zinc-900">
            <tr className="border-t-2 border-zinc-300 dark:border-zinc-700">
              <td className="sticky left-0 bg-zinc-100 px-2 py-2 dark:bg-zinc-900" />
              {TIPOS.map((t) => (
                <td key={t} className="overflow-hidden border-l border-zinc-300 px-2.5 py-2 dark:border-zinc-700">
                  <span className="flex items-center justify-between gap-2">
                    <Icone tipo={t} apagado={!totais[t]} />
                    <span className="min-w-0 whitespace-nowrap text-right leading-tight">
                      {formatar(totais[t])}
                      {t === 'diario' && previsaoMes > 0 && <span className="block truncate text-[11px] font-normal text-pink-600/80 dark:text-pink-400/80">+{formatar(previsaoMes)} previsto</span>}
                    </span>
                  </span>
                </td>
              ))}
              <td className="px-3 py-2 text-right">{dias.length ? formatar(dias.at(-1)!.saldoCentavos) : ''}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
