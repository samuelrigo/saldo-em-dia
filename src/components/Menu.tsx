import type { ReactNode } from 'react';

export type Tela = 'saldos' | 'horizonte' | 'totais' | 'tags' | 'previsao' | 'cartoes' | 'menu';

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

export const ICONES = {
  saldos: svg(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M3 14h18M9 9v11" /></>),
  totais: svg(<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>),
  previsao: svg(<><circle cx="12" cy="12" r="9" strokeDasharray="3 3" /><path d="M10 8h2a4 4 0 0 1 0 8h-2z" /></>),
  cartoes: svg(<><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M2.5 10h19M6 15h4" /></>),
  horizonte: svg(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7.5 4v16M12 4v16M16.5 4v16" /></>),
  tags: svg(<><path d="M3 12V4h8l9 9-8 8-9-9z" /><circle cx="7.5" cy="8.5" r="1.3" /></>),
  menu: svg(<><path d="M4 6h16M4 12h16M4 18h10" /></>),
  mais: svg(<><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></>),
  adicionar: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>),
  hoje: svg(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><circle cx="12" cy="15" r="1.6" fill="currentColor" /></>),
  config: svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>),
};

export const NOMES: Record<Tela, string> = { saldos: 'saldos', horizonte: 'horizonte de saldos', totais: 'totais', tags: 'tags', previsao: 'previsão de diário', cartoes: 'cartões de crédito', menu: 'menu' };
const TELAS: Tela[] = ['saldos', 'horizonte', 'totais', 'tags', 'previsao', 'cartoes'];
/** telas que ficam dentro do menu */
export const DENTRO_DO_MENU: Tela[] = ['menu', 'previsao', 'cartoes'];

interface Props {
  tela: Tela;
  onTela: (t: Tela) => void;
  onAdicionar: () => void;
  onHoje: () => void;
  onConfig: () => void;
  /** quem está logado (só com Supabase) */
  conta?: { nome: string; email: string };
}

const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition';
const normal = 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100';
const atual = 'bg-violet-600/10 text-violet-700 dark:bg-violet-500/10 dark:text-violet-400';

/** Barra lateral no computador. */
export function MenuLateral({ tela, onTela, onAdicionar, onHoje, onConfig, conta }: Props) {
  return (
    <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-1 border-r border-zinc-200 bg-zinc-100/60 p-3 md:flex dark:border-zinc-800 dark:bg-zinc-900/40">
      <div className="mb-4 flex items-center gap-2 px-2 pt-1 text-base font-bold">
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-7 w-7" /> saldo em dia
      </div>
      <nav aria-label="telas" className="space-y-1">
        {TELAS.map((t) => (
          <button key={t} className={`${item} ${tela === t ? atual : normal}`} aria-current={tela === t ? 'page' : undefined} onClick={() => onTela(t)}>
            {ICONES[t]} {NOMES[t]}
          </button>
        ))}
      </nav>
      <hr className="my-3 border-zinc-200 dark:border-zinc-800" />
      <button className={`${item} ${normal}`} onClick={onAdicionar}>{ICONES.adicionar} adicionar</button>
      <button className={`${item} ${normal}`} onClick={onHoje}>{ICONES.hoje} ir para hoje</button>
      <div className="mt-auto space-y-2">
        {import.meta.env.MODE === 'demo' && (
          <p className="rounded-lg bg-amber-500/15 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">demo com dados fictícios</p>
        )}
        <button className={`${item} ${normal}`} onClick={onConfig}>{ICONES.config} configurações</button>
        {conta && (
          <button
            className={`flex w-full items-center gap-3 rounded-lg border-t border-zinc-200 px-3 pt-3 pb-2 text-left transition dark:border-zinc-800 ${tela === 'menu' ? 'text-violet-700 dark:text-violet-400' : 'hover:bg-zinc-200/70 dark:hover:bg-zinc-800'}`}
            onClick={() => onTela('menu')}
            aria-current={tela === 'menu' ? 'page' : undefined}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-600 text-sm font-bold text-white">{conta.nome.slice(0, 1)}</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{conta.nome}</span>
              <span className="block truncate text-xs text-zinc-500">{conta.email}</span>
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}

/** Barra inferior no celular, com o botão de adicionar no meio. */
export function MenuInferior({ tela, onTela, onAdicionar }: Props) {
  const botao = (ativo: boolean) =>
    `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${ativo ? 'text-violet-600 dark:text-violet-400' : 'text-zinc-500'}`;
  return (
    <nav
      aria-label="telas"
      className="fixed inset-x-0 bottom-0 z-40 flex items-end border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-zinc-800 dark:bg-zinc-950/95"
    >
      <button className={botao(tela === 'saldos')} onClick={() => onTela('saldos')}>{ICONES.saldos} saldos</button>
      <button className={botao(tela === 'totais')} onClick={() => onTela('totais')}>{ICONES.totais} totais</button>
      <button className="flex flex-1 justify-center" onClick={onAdicionar} aria-label="adicionar lançamento">
        <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-violet-600 text-2xl text-white shadow-lg">+</span>
      </button>
      <button className={botao(tela === 'tags')} onClick={() => onTela('tags')}>{ICONES.tags} tags</button>
      <button className={botao(DENTRO_DO_MENU.includes(tela))} onClick={() => onTela('menu')}>{ICONES.menu} menu</button>
    </nav>
  );
}
