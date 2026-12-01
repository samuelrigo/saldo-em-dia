import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { Tipo } from '../core/types';
import { dataBR, diasNoMes, somarDias } from '../core/dates';

export const COR_TIPO: Record<Tipo, string> = {
  entrada: 'bg-teal-500',
  saida: 'bg-red-500',
  diario: 'bg-pink-500',
  economia: 'bg-lime-500',
  cartao: 'bg-sky-500',
};

export function Bolinha({ tipo }: { tipo: Tipo }) {
  return <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${COR_TIPO[tipo]}`} aria-hidden />;
}

const LETRA: Partial<Record<Tipo, string>> = { diario: 'D', economia: 'E', cartao: 'C' };

/** Ícone redondo de cada tipo; apagado quando a célula está zerada. */
export function Icone({ tipo, apagado = false, mais = false }: { tipo: Tipo; apagado?: boolean; mais?: boolean }) {
  const seta = mais ? 'M10 4v12M4 10h12' : tipo === 'entrada' ? 'M15 5 5 15M5 8v7h7' : tipo === 'saida' ? 'M5 15 15 5M8 5h7v7' : null;
  return (
    <span
      aria-hidden
      className={`inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold leading-none ${
        apagado ? 'bg-zinc-300 text-zinc-100 dark:bg-zinc-800 dark:text-zinc-600' : `${COR_TIPO[tipo]} text-zinc-900`
      }`}
    >
      {seta ? (
        <svg viewBox="0 0 20 20" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d={seta} />
        </svg>
      ) : (
        LETRA[tipo]
      )}
    </span>
  );
}

/** Ícone da previsão de diário: o "D" com contorno tracejado. */
export function IconePrevisao({ apagado = false }: { apagado?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed text-[10px] font-bold leading-none ${
        apagado ? 'border-zinc-400 text-zinc-400 dark:border-zinc-700 dark:text-zinc-600' : 'border-pink-500 text-pink-500'
      }`}
    >
      D
    </span>
  );
}

export function Modal({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onMouseDown={onFechar}>
      <div
        role="dialog"
        aria-label={titulo}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl dark:bg-zinc-900"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button onClick={onFechar} className="rounded-lg px-2 py-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="fechar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const btn = 'rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50';
export const btnPrim = `${btn} bg-violet-600 text-white hover:bg-violet-500`;
export const btnSec = `${btn} border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800`;
export const btnPerigo = `${btn} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950`;
export const input = 'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500 dark:border-zinc-700 dark:bg-zinc-950';
export const label = 'mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400';

export function TagChip({ nome, cor, ativo = true, onClick }: { nome: string; cor: string; ativo?: boolean; onClick?: () => void }) {
  const Comp = onClick ? 'button' : 'span';
  return (
    <Comp
      {...(onClick ? { type: 'button' as const, onClick, 'aria-pressed': ativo } : {})}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium transition ${
        ativo ? '' : 'border-zinc-300 text-zinc-400 dark:border-zinc-700 dark:text-zinc-500'
      }`}
      style={ativo ? { borderColor: cor, backgroundColor: `${cor}22` } : undefined}
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ativo ? cor : '#a1a1aa' }} />
      {nome}
    </Comp>
  );
}

/** dd/mm/aaaa → ISO, ou null se não for uma data válida */
function lerData(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return null;
  const [d, mes, a] = [+m[1], +m[2], +m[3]];
  if (mes < 1 || mes > 12 || d < 1 || a < 1900 || d > diasNoMes(a, mes)) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** coloca as barras enquanto digita: 3011 → 30/11 */
function mascaraData(texto: string): string {
  const n = texto.replace(/\D/g, '').slice(0, 8);
  return [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/');
}

/**
 * Campo de data com uma única parada no tab (o input nativo para em dia, mês e ano).
 * Digita dd/mm/aaaa, ↑/↓ muda um dia, e o ícone abre o calendário do sistema.
 */
export function CampoData({ value, onChange, vazio = false }: { value: string; onChange: (iso: string) => void; vazio?: boolean }) {
  const [texto, setTexto] = useState(value ? dataBR(value) : '');
  const nativo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (lerData(texto) !== value) setTexto(value ? dataBR(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const digitar = (bruto: string) => {
    const t = mascaraData(bruto);
    setTexto(t);
    const iso = lerData(t);
    if (iso) onChange(iso);
    else if (!t && vazio) onChange('');
  };

  return (
    <div className="relative">
      <input
        className={`${input} num pr-9`}
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        value={texto}
        onChange={(e) => digitar(e.target.value)}
        onBlur={() => setTexto(value ? dataBR(value) : '')}
        onKeyDown={(e) => {
          if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && value) {
            e.preventDefault();
            onChange(somarDias(value, e.key === 'ArrowUp' ? 1 : -1));
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="abrir calendário"
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
        onClick={() => {
          const el = nativo.current;
          if (!el) return;
          try {
            el.showPicker();
          } catch {
            el.focus();
          }
        }}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      </button>
      {/* input nativo escondido, só para o calendário do sistema */}
      <input
        ref={nativo}
        type="date"
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-0 h-0 w-full opacity-0"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </div>
  );
}
