import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Dia, Lancamento, Tag, Tipo } from './core/types';
import { projetar } from './core/projetar';
import { hoje, mesCurto, mesDe, parse, primeiroDia, somarMesesMes, ultimoDia } from './core/dates';
import { useStore } from './store';
import { SaldosTable } from './components/SaldosTable';
import { ResumoAnual } from './components/ResumoAnual';
import { LancamentoModal } from './components/LancamentoModal';
import { DiaPanel } from './components/DiaPanel';
import { ConfigModal } from './components/ConfigModal';
import { Totais } from './components/Totais';
import { TagsTela } from './components/TagsTela';
import { TagModal } from './components/TagModal';
import { DENTRO_DO_MENU, ICONES, MenuInferior, MenuLateral, NOMES, type Tela } from './components/Menu';
import { MenuTela, type Conta } from './components/MenuTela';
import { PrevisaoTela } from './components/PrevisaoTela';
import { CartoesTela } from './components/CartoesTela';
import { HorizonteTela } from './components/HorizonteTela';
import { SaldosMobile } from './components/SaldosMobile';
import { btnSec } from './components/ui';

type Aberto =
  | { kind: 'nenhum' }
  | { kind: 'novo'; data: string; tipo?: Tipo }
  | { kind: 'editar'; lanc: Lancamento; ocorrencia?: { data: string; dataCompra?: string; valorCentavos: number } }
  | { kind: 'dia'; data: string }
  | { kind: 'config' }
  | { kind: 'tag'; tag?: Tag };

interface PropsApp {
  conta?: Conta;
  onSair?: () => void;
  onEditarPerfil?: (nome: string, novaSenha?: string) => Promise<string | null>;
}

export default function App({ conta, onSair, onEditarPerfil }: PropsApp) {
  const { pronto, erro, fecharErro, lancamentos, config, tags, cartoes } = useStore();
  const [ano, setAno] = useState(() => Number(hoje().slice(0, 4))); // ano exibido (jan a dez)
  const [mes, setMes] = useState(() => mesDe(hoje()));
  const [aberto, setAberto] = useState<Aberto>({ kind: 'nenhum' });
  const [tela, setTela] = useState<Tela>('saldos');


  const inicio = `${ano}-01`;
  const fim = `${ano}-12`;
  // Abas de ano: do ano do saldo inicial (ou o atual) até 2 anos à frente, incluindo o ano aberto
  const anoHoje = Number(hoje().slice(0, 4));
  const primeiroAno = Math.min(anoHoje, Number(config.dataSaldoInicial.slice(0, 4)), ano);
  // Scroll infinito com lazy loading: carrega só até alguns meses depois do selecionado
  // e vai buscando mais LOTE meses quando a rolagem chega perto do fim
  const LOTE = 3;
  const [ateMes, setAteMes] = useState(() => somarMesesMes(mesDe(hoje()), LOTE));
  const ultimoAno = Number(ateMes.slice(0, 4));
  const anos = Array.from({ length: Math.max(anoHoje + 2, ultimoAno) - primeiroAno + 1 }, (_, i) => primeiroAno + i);

  // A tabela de saldos rola direto de um ano para o outro (dez → jan do ano seguinte)
  const meses = useMemo(() => {
    const lista: string[] = [];
    for (let m = `${primeiroAno}-01`; m <= ateMes; m = somarMesesMes(m, 1)) lista.push(m);
    return lista;
  }, [primeiroAno, ateMes]);
  const diasTodos = useMemo(
    () => projetar(lancamentos, config, primeiroDia(meses[0]), ultimoDia(meses.at(-1)!), tags, hoje(), cartoes),
    [lancamentos, config, meses, tags, cartoes],
  );
  const porMes = useMemo(() => {
    const mapa = new Map<string, typeof diasTodos>();
    for (const d of diasTodos) {
      const m = d.data.slice(0, 7);
      const l = mapa.get(m);
      if (l) l.push(d);
      else mapa.set(m, [d]);
    }
    return mapa;
  }, [diasTodos]);
  const diasDoMes = (m: string) => porMes.get(m) ?? [];
  // resumo do ano aberto (os 12 meses, mesmo os que a tabela ainda não carregou)
  const dias = useMemo(
    () => projetar(lancamentos, config, primeiroDia(inicio), ultimoDia(fim), tags, hoje(), cartoes),
    [lancamentos, config, inicio, fim, tags, cartoes],
  );

  // O ano das abas acompanha o mês selecionado
  useEffect(() => setAno(Number(mes.slice(0, 4))), [mes]);

  // Horizonte: 12 meses a partir do mês atual, independente do ano aberto
  const mesesHorizonte = useMemo(() => Array.from({ length: 12 }, (_, i) => somarMesesMes(mesDe(hoje()), i)), []);
  const diasHorizonte = useMemo(
    () =>
      tela === 'horizonte'
        ? projetar(lancamentos, config, primeiroDia(mesesHorizonte[0]), ultimoDia(mesesHorizonte[11]), tags, hoje(), cartoes)
        : [],
    [tela, lancamentos, config, tags, cartoes, mesesHorizonte],
  );


  // Rolagem horizontal entre os meses
  const scrollerRef = useRef<HTMLDivElement>(null);
  const alvo = useRef<string | null>(mesDe(hoje()));

  const inicioDoMes = (sc: HTMLElement, m: string) => {
    const el = document.getElementById(`mes-${m}`);
    return el ? el.offsetLeft - sc.offsetLeft - (parseFloat(getComputedStyle(sc).scrollPaddingLeft) || 0) : null;
  };

  // Enquanto a rolagem foi pedida por um botão, o scroll não muda o mês selecionado
  const rolandoPorBotao = useRef(false);
  const fimDaRolagem = useRef(0);

  const rolarPara = useCallback((m: string, suave = true) => {
    const sc = scrollerRef.current;
    const left = sc && inicioDoMes(sc, m);
    if (sc && left !== null) {
      rolandoPorBotao.current = true;
      clearTimeout(fimDaRolagem.current);
      fimDaRolagem.current = window.setTimeout(() => (rolandoPorBotao.current = false), 800);
      sc.scrollTo({ left, behavior: suave ? 'smooth' : 'auto' });
    }
  }, []);

  useLayoutEffect(() => {
    if (pronto && alvo.current) {
      rolarPara(alvo.current, false);
      alvo.current = null;
    }
  }, [pronto, meses, tela, rolarPara]);

  const irPara = useCallback(
    (m: string) => {
      const a = Number(m.slice(0, 4));
      setMes(m);
      setAno(a);
      const ate = somarMesesMes(m, LOTE);
      setAteMes((x) => (ate > x ? ate : x));
      if (m < meses[0] || somarMesesMes(m, LOTE) > meses.at(-1)!) alvo.current = m;
      else if (tela === 'saldos') rolarPara(m);
      else alvo.current = m;
    },
    [meses, tela, rolarPara],
  );

  // O mês "atual" acompanha o que está à esquerda do scroll
  const frame = useRef(0);
  const aoRolar = () => {
    if (rolandoPorBotao.current) {
      // estende a trava até a animação terminar
      clearTimeout(fimDaRolagem.current);
      fimDaRolagem.current = window.setTimeout(() => (rolandoPorBotao.current = false), 150);
      return;
    }
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const sc = scrollerRef.current;
      if (!sc) return;
      // perto do fim: carrega mais alguns meses
      if (sc.scrollLeft + sc.clientWidth > sc.scrollWidth - 2 * 904) setAteMes((x) => (x === meses.at(-1) ? somarMesesMes(x, LOTE) : x));
      let visivel = meses[0];
      for (const m of meses) {
        const left = inicioDoMes(sc, m);
        if (left !== null && left <= sc.scrollLeft + 60) visivel = m;
      }
      // no fim da rolagem vários meses cabem na tela: mantém o selecionado se ele estiver inteiro à vista
      const noFim = sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 2;
      setMes((atual) => {
        if (!noFim) return visivel;
        const el = document.getElementById(`mes-${atual}`);
        const left = inicioDoMes(sc, atual);
        return el && left !== null && left >= sc.scrollLeft - 2 && left + el.offsetWidth <= sc.scrollLeft + sc.clientWidth + 2
          ? atual
          : visivel;
      });
    });
  };

  // Setas do teclado trocam de mês (quando nenhum modal está aberto)
  const nadaAberto = aberto.kind === 'nenhum';
  useEffect(() => {
    if (!nadaAberto) return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight') irPara(somarMesesMes(mes, 1));
      if (e.key === 'ArrowLeft') irPara(somarMesesMes(mes, -1));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [nadaAberto, mes, irPara]);

  const diaAberto: Dia | undefined =
    aberto.kind === 'dia' ? diasTodos.find((d) => d.data === aberto.data) ?? dias.find((d) => d.data === aberto.data) ?? diasHorizonte.find((d) => d.data === aberto.data) : undefined;
  const fechar = () => setAberto({ kind: 'nenhum' });

  if (!pronto) return <div className="p-6 text-zinc-500">carregando…</div>;

  const menuProps = {
    tela,
    onTela: (t: Tela) => {
      if (t === 'saldos') alvo.current = mes;
      setTela(t);
    },
    onAdicionar: () => setAberto({ kind: 'novo', data: mes === mesDe(hoje()) ? hoje() : primeiroDia(mes) }),
    onHoje: () => irPara(mesDe(hoje())),
    onConfig: () => setAberto({ kind: 'config' }),
    conta,
  };

  return (
    <div className="flex min-h-full">
      <MenuLateral {...menuProps} />
      <MenuInferior {...menuProps} />
      <main className="min-w-0 flex-1 space-y-4 pb-24 md:pb-6">
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50/95 px-3 py-3 backdrop-blur sm:px-6 dark:border-zinc-800 dark:bg-zinc-950/95">
        {/* celular: hoje | ‹ mês › | horizonte */}
        <div className="grid w-full grid-cols-[3rem_1fr_3rem] items-center md:hidden">
          <button onClick={() => irPara(mesDe(hoje()))} aria-label="ir para hoje" className="flex h-10 w-10 flex-col overflow-hidden rounded-lg border border-zinc-300 dark:border-zinc-700">
            <span className="h-2 bg-violet-600" />
            <span className="num flex-1 text-sm font-bold leading-7">{parse(hoje()).d}</span>
          </button>
          {tela === 'saldos' || tela === 'totais' || tela === 'tags' ? (
            <div className="flex items-center justify-center gap-2">
              <button className="px-3 py-1 text-xl text-zinc-500" onClick={() => irPara(somarMesesMes(mes, -1))} aria-label="mês anterior">‹</button>
              <span className="num min-w-24 text-center text-xl font-bold">{mesCurto(mes).replace(/\/20(\d\d)$/, '/$1')}</span>
              <button className="px-3 py-1 text-xl text-zinc-500" onClick={() => irPara(somarMesesMes(mes, 1))} aria-label="próximo mês">›</button>
            </div>
          ) : (
            <h1 className="truncate text-center text-lg font-bold">
              {tela === 'previsao' || tela === 'cartoes' ? <button className="mr-2 text-zinc-500" onClick={() => setTela('menu')} aria-label="voltar para o menu">←</button> : null}
              {NOMES[tela]}
            </h1>
          )}
          <button
            onClick={() => menuProps.onTela(tela === 'horizonte' ? 'saldos' : 'horizonte')}
            aria-label={tela === 'horizonte' ? 'voltar para saldos' : 'horizonte de saldos'}
            className={`flex h-10 w-10 items-center justify-center justify-self-end rounded-lg ${tela === 'horizonte' ? 'bg-violet-600 text-white' : 'bg-violet-500/15 text-violet-600 dark:text-violet-400'}`}
          >
            {ICONES.horizonte}
          </button>
        </div>

        <h1 className="hidden items-center gap-2 text-lg font-bold md:flex">
          {tela === 'menu' && conta ? 'perfil' : NOMES[tela]}
        </h1>
        <div className={`hidden items-center gap-1 ${tela === 'horizonte' || DENTRO_DO_MENU.includes(tela) ? '' : 'md:flex'}`}>
          <button className={btnSec} onClick={() => irPara(somarMesesMes(mes, -1))} aria-label="mês anterior">‹</button>
          <button className={btnSec} onClick={() => irPara(somarMesesMes(mes, 1))} aria-label="próximo mês">›</button>
          <div className="ml-2 flex rounded-lg border border-zinc-300 p-0.5 dark:border-zinc-700" role="tablist" aria-label="ano">
            {anos.map((a) => (
              <button
                key={a}
                role="tab"
                aria-selected={a === ano}
                onClick={() => irPara(a === anoHoje ? mesDe(hoje()) : `${a}-01`)}
                className={`num rounded-md px-3 py-1.5 text-sm font-medium ${
                  a === ano ? 'bg-violet-600 text-white' : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-4 px-3 sm:px-6">

      {tela !== 'horizonte' && !DENTRO_DO_MENU.includes(tela) && (
        <div className="hidden md:block"><ResumoAnual dias={dias} mesAtual={mes} onMes={irPara} /></div>
      )}

      {lancamentos.length === 0 && (tela === 'saldos' || tela === 'totais') && (
        <div className="rounded-xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-500 dark:border-zinc-700">
          comece em <strong>configurações</strong> informando o saldo atual da conta, depois adicione salário, contas fixas e a fatura do cartão
          como lançamentos <em>todo mês</em>.
        </div>
      )}

      </div>

      {tela === 'totais' ? (
        <Totais mes={mes} dias={diasDoMes(mes)} tags={tags} />
      ) : tela === 'menu' ? (
        <MenuTela conta={conta} onTela={setTela} onConfig={() => setAberto({ kind: 'config' })} onSair={onSair} onEditarPerfil={onEditarPerfil} />
      ) : tela === 'previsao' ? (
        <PrevisaoTela />
      ) : tela === 'cartoes' ? (
        <CartoesTela />
      ) : tela === 'horizonte' ? (
        <HorizonteTela meses={mesesHorizonte} dias={diasHorizonte} onDia={(data) => setAberto({ kind: 'dia', data })} />
      ) : tela === 'tags' ? (
        <TagsTela
          mes={mes}
          dias={diasDoMes(mes)}
          tags={tags}
          onNova={() => setAberto({ kind: 'tag' })}
          onEditar={(tag) => setAberto({ kind: 'tag', tag })}
        />
      ) : (
      <>
      <SaldosMobile
        dias={diasDoMes(mes)}
        onDia={(d) => setAberto({ kind: 'dia', data: d.data })}
        onAdicionar={(data, tipo) => setAberto({ kind: 'novo', data, tipo })}
      />
      <div
        ref={scrollerRef}
        onScroll={aoRolar}
        className="hidden md:flex gap-6 overflow-x-auto scroll-px-3 pb-4 sm:scroll-px-6 [&>section:first-child]:ml-3 sm:[&>section:first-child]:ml-6"
      >
        {meses.map((m, i) =>
          // lazy: só monta a tabela dos meses perto do selecionado; os outros guardam o lugar
          Math.abs(i - meses.indexOf(mes)) <= 2 ? (
            <SaldosTable key={m} mes={m} ativo={m === mes} dias={diasDoMes(m)} onDia={(d) => setAberto({ kind: 'dia', data: d.data })}
              onAdicionar={(data, tipo) => setAberto({ kind: 'novo', data, tipo })} />
          ) : (
            <section key={m} id={`mes-${m}`} aria-hidden className="w-[880px] shrink-0" />
          ),
        )}
        <div aria-hidden className="w-3 shrink-0 sm:w-6" />
      </div>
      </>
      )}
      </main>

      {erro && (
        <div role="alert" className="fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-lg items-start gap-3 rounded-xl bg-red-600 px-4 py-3 text-sm text-white shadow-lg">
          <span className="flex-1">{erro}</span>
          <button onClick={fecharErro} aria-label="fechar aviso" className="font-bold">✕</button>
        </div>
      )}

      {aberto.kind === 'novo' && <LancamentoModal dataPadrao={aberto.data} tipoPadrao={aberto.tipo} onFechar={fechar} />}
      {aberto.kind === 'editar' && <LancamentoModal existente={aberto.lanc} ocorrencia={aberto.ocorrencia} dataPadrao={aberto.lanc.dataInicio} onFechar={fechar} />}
      {aberto.kind === 'config' && <ConfigModal onFechar={fechar} />}
      {aberto.kind === 'tag' && <TagModal existente={aberto.tag} onFechar={fechar} />}
      {diaAberto && (
        <DiaPanel
          dia={diaAberto}
          onFechar={fechar}
          onEditar={(lanc, o) => setAberto({ kind: 'editar', lanc, ocorrencia: { data: o.data, dataCompra: o.dataCompra, valorCentavos: o.valorCentavos } })}
          onNovo={(data) => setAberto({ kind: 'novo', data })}
        />
      )}
    </div>
  );
}
