import { useRef, useState } from 'react';
import type { Dia, Tipo } from '../core/types';
import { ROTULOS, TIPOS } from '../core/types';
import { formatar } from '../core/money';
import { dataBR, hoje, parse } from '../core/dates';
import { totaisDoPeriodo } from '../core/projetar';
import { COR_SALDO } from './SaldosTable';
import { Icone, IconePrevisao } from './ui';

type Filtro = Tipo | 'todas';
const CHAVE = 'saldo-diario:filtro-mobile';
/** Ordem ao arrastar para o lado. */
const ORDEM: Filtro[] = [...TIPOS, 'todas'];

function lerFiltro(): Filtro {
  try {
    const v = localStorage.getItem(CHAVE);
    if (v === 'todas' || (TIPOS as string[]).includes(v ?? '')) return v as Filtro;
  } catch {
    /* sem armazenamento */
  }
  return 'todas';
}

const IconeTodas = () => (
  <span aria-hidden className="grid h-[18px] w-[18px] shrink-0 grid-cols-2 gap-[2px] p-[2px]">
    {['bg-violet-500', 'bg-red-500', 'bg-pink-500', 'bg-sky-500'].map((c) => <span key={c} className={`rounded-full ${c}`} />)}
  </span>
);

interface Props {
  dias: Dia[];
  onDia: (d: Dia) => void;
  onAdicionar: (data: string, tipo: Tipo) => void;
}

/** Tabela de saldos para celular: um mês, dia | tipo escolhido | saldo. */
export function SaldosMobile({ dias, onDia, onAdicionar }: Props) {
  const [filtro, setFiltroState] = useState<Filtro>(lerFiltro);
  const [escolhendo, setEscolhendo] = useState(false);
  const h = hoje();
  const totais = totaisDoPeriodo(dias);
  const previsaoMes = dias.reduce((s, d) => s + d.previsaoCentavos, 0);

  const setFiltro = (f: Filtro) => {
    setFiltroState(f);
    setEscolhendo(false);
    try {
      localStorage.setItem(CHAVE, f);
    } catch {
      /* ignora */
    }
  };

  const tipos: Tipo[] = filtro === 'todas' ? TIPOS : [filtro];

  // Arrastar para o lado troca o tipo mostrado (esquerda = próximo, direita = anterior)
  const toque = useRef<{ x: number; y: number } | null>(null);
  const [direcao, setDirecao] = useState<'esq' | 'dir' | null>(null);
  const trocar = (passo: 1 | -1) => {
    const i = ORDEM.indexOf(filtro);
    setDirecao(passo === 1 ? 'esq' : 'dir');
    setFiltro(ORDEM[(i + passo + ORDEM.length) % ORDEM.length]);
  };
  const aoTocar = (e: React.TouchEvent) => {
    toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const aoSoltar = (e: React.TouchEvent) => {
    const t = toque.current;
    toque.current = null;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x;
    const dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) trocar(dx < 0 ? 1 : -1);
  };

  const celula = (d: Dia, t: Tipo) => {
    const valor = d.totais[t];
    const prev = t === 'diario' ? d.previsaoCentavos : 0;
    const soPrevisao = !valor && prev > 0;
    return (
      <div className={`flex items-center justify-between gap-2 px-3 py-2.5 ${valor ? '' : soPrevisao ? 'text-pink-600/80 dark:text-pink-400/80' : 'text-zinc-300 dark:text-zinc-700'}`}>
        <button
          type="button"
          className="-m-2 p-2"
          aria-label={`adicionar ${ROTULOS[t].toLowerCase()} em ${dataBR(d.data)}`}
          onClick={(e) => {
            e.stopPropagation();
            onAdicionar(d.data, t);
          }}
        >
          {soPrevisao ? <IconePrevisao /> : <Icone tipo={t} apagado={!valor} />}
        </button>
        <span className="whitespace-nowrap">{formatar(soPrevisao ? prev : valor)}</span>
      </div>
    );
  };

  return (
    <section className="-mt-4 md:hidden">
      <div className="sticky top-[65px] z-20 grid grid-cols-[3rem_1fr_1fr] items-center border-b border-zinc-200 bg-zinc-50/95 py-2 text-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <span className="text-center text-zinc-500">dia</span>
        <button
          className="mr-2 flex items-center justify-between gap-2 rounded-full border border-zinc-300 px-3 py-1.5 font-semibold dark:border-zinc-700"
          onClick={() => setEscolhendo(true)}
          aria-haspopup="dialog"
        >
          <span className="flex items-center gap-2">
            {filtro === 'todas' ? <IconeTodas /> : <Icone tipo={filtro} />}
            {filtro === 'todas' ? 'todas' : ROTULOS[filtro]}
          </span>
          <span className="text-zinc-400">▾</span>
        </button>
        <span className="pr-3 text-right text-zinc-500">saldo</span>
        <div className="col-span-3 flex justify-center gap-1.5 pt-2" aria-hidden>
          {ORDEM.map((f) => (
            <span key={f} className={`h-1.5 rounded-full transition-all ${f === filtro ? 'w-4 bg-zinc-500' : 'w-1.5 bg-zinc-300 dark:bg-zinc-700'}`} />
          ))}
        </div>
      </div>

      <div
        key={filtro}
        className={`num text-[15px] ${direcao === 'esq' ? 'animate-[entra-dir_180ms_ease-out]' : direcao === 'dir' ? 'animate-[entra-esq_180ms_ease-out]' : ''}`}
        onTouchStart={aoTocar}
        onTouchEnd={aoSoltar}
      >
        {dias.map((d) => {
          const ehHoje = d.data === h;
          return (
            <div
              key={d.data}
              onClick={() => onDia(d)}
              className={`grid grid-cols-[3rem_1fr_1fr] border-b ${filtro === 'todas' ? 'border-zinc-300 dark:border-zinc-700' : 'border-zinc-200 dark:border-zinc-800/70'}`}
            >
              <div className={`flex justify-center py-2.5 ${ehHoje ? 'bg-zinc-900 font-bold text-white dark:bg-zinc-100 dark:text-zinc-900' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400'}`}>
                {parse(d.data).d}
              </div>
              <div className="divide-y divide-zinc-200 border-l border-zinc-200 dark:divide-zinc-800/70 dark:border-zinc-800">
                {tipos.map((t) => <div key={t}>{celula(d, t)}</div>)}
              </div>
              <div className={`px-3 py-2.5 text-right font-medium ${COR_SALDO[d.status]}`}>{d.status === 'vazio' ? '—' : formatar(d.saldoCentavos)}</div>
            </div>
          );
        })}
        <div className="grid grid-cols-[3rem_1fr_1fr] bg-zinc-100 font-semibold dark:bg-zinc-900">
          <div />
          <div className="divide-y divide-zinc-200 border-l border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {tipos.map((t) => (
              <div key={t} className="flex items-center justify-between gap-2 px-3 py-2.5">
                <Icone tipo={t} apagado={!totais[t]} />
                <span className="text-right">
                  {formatar(totais[t])}
                  {t === 'diario' && previsaoMes > 0 && <span className="block text-[11px] font-normal text-pink-600/80 dark:text-pink-400/80">+{formatar(previsaoMes)} previsto</span>}
                </span>
              </div>
            ))}
          </div>
          <div className="px-3 py-2.5 text-right">{dias.length && dias.at(-1)!.status !== 'vazio' ? formatar(dias.at(-1)!.saldoCentavos) : ''}</div>
        </div>
      </div>

      {escolhendo && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={() => setEscolhendo(false)}>
          <div role="dialog" aria-label="mostrar" className="w-full rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] dark:bg-zinc-900" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <h2 className="text-lg font-semibold">mostrar</h2>
              <button className="px-2 text-zinc-500" onClick={() => setEscolhendo(false)} aria-label="fechar">✕</button>
            </div>
            {[...TIPOS, 'todas' as const].map((f) => (
              <button
                key={f}
                className="flex w-full items-center gap-4 border-b border-zinc-200 px-5 py-4 text-left text-base font-medium last:border-0 dark:border-zinc-800"
                onClick={() => setFiltro(f)}
              >
                {f === 'todas' ? <IconeTodas /> : <Icone tipo={f} />}
                <span className="flex-1">{f === 'todas' ? 'todas' : f === 'cartao' ? 'gastos com cartão' : ROTULOS[f]}</span>
                {filtro === f && <span className="text-violet-500">✓</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
