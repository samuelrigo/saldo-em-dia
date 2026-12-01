import { useRef, useState } from 'react';
import type { Lancamento, ModoRepeticao, Repeticao, Tipo } from '../core/types';
import { REPETICOES, ROTULOS, TIPOS } from '../core/types';
import { formatar, paraInput, parseValor } from '../core/money';
import { editarOcorrencia, editavelPorOcorrencia, valorParcela, type EscopoEdicao } from '../core/expandir';
import { vencimentoDaCompra } from '../core/cartao';
import { dataBR } from '../core/dates';
import { useStore, novoId } from '../store';
import { Bolinha, CampoData, Modal, TagChip, btnPerigo, btnPrim, btnSec, input, label } from './ui';

type ModoRep = ModoRepeticao;

interface Props {
  existente?: Lancamento;
  dataPadrao: string;
  tipoPadrao?: Tipo;
  /** editando a partir de um dia: a ocorrência clicada (permite "só esta / esta e as próximas / todas") */
  ocorrencia?: { data: string; dataCompra?: string; valorCentavos: number };
  onFechar: () => void;
}

export function LancamentoModal({ existente, dataPadrao, tipoPadrao, ocorrencia, onFechar }: Props) {
  const salvar = useStore((s) => s.salvarLancamento);
  const excluir = useStore((s) => s.excluirLancamento);
  const todasTags = useStore((s) => s.tags);
  const cartoes = useStore((s) => s.cartoes);
  const salvarCartao = useStore((s) => s.salvarCartao);

  const [tipo, setTipo] = useState<Tipo>(existente?.tipo ?? tipoPadrao ?? 'saida');
  // na ocorrência com valor próprio (ex.: só janeiro mudou), mostra o valor daquele dia
  const excecaoValor = ocorrencia && existente ? existente.excecoes?.[ocorrencia.data] : undefined;
  const valorInicial = typeof excecaoValor === 'number' ? excecaoValor : existente?.valorCentavos;
  const [valor, setValor] = useState(valorInicial !== undefined ? paraInput(valorInicial) : '');
  const [pendente, setPendente] = useState<Lancamento | null>(null);
  const excluirLancamento = useStore((s) => s.excluirLancamento);
  const [data, setData] = useState(existente?.dataInicio ?? dataPadrao);
  const [descricao, setDescricao] = useState(existente?.descricao ?? '');
  const [tagsSel, setTagsSel] = useState<string[]>(existente?.tags ?? []);
  // gasto de cartão sempre precisa de um cartão (novo lançamento já vem com o primeiro escolhido)
  const [cartaoId, setCartaoId] = useState(existente?.cartaoId ?? (existente ? '' : cartoes[0]?.id ?? ''));
  const [novoCartao, setNovoCartao] = useState({ nome: '', fech: '', venc: '' });
  const [erroCartao, setErroCartao] = useState('');
  const criarCartao = async () => {
    const dia = (v: string) => (/^\d{1,2}$/.test(v.trim()) && +v >= 1 && +v <= 31 ? +v : null);
    const f = dia(novoCartao.fech);
    const v = dia(novoCartao.venc);
    if (!novoCartao.nome.trim()) return setErroCartao('dê um nome ao cartão, ex.: nubank.');
    if (!f || !v) return setErroCartao('fechamento e vencimento: dias de 1 a 31.');
    const id = novoId();
    await salvarCartao({ id, criadoEm: new Date().toISOString(), nome: novoCartao.nome.trim(), diaFechamento: f, diaVencimento: v });
    setCartaoId(id);
    setErroCartao('');
  };
  const cartao = tipo === 'cartao' ? cartoes.find((c) => c.id === cartaoId) : undefined;
  const [modo, setModo] = useState<ModoRep>(existente?.repeticao.kind ?? 'unica');
  const [parcelas, setParcelas] = useState(existente?.repeticao.kind === 'parcelada' ? existente.repeticao.parcelas : 2);
  const [ate, setAte] = useState(existente && 'ate' in existente.repeticao ? existente.repeticao.ate ?? '' : '');
  const [menuRep, setMenuRep] = useState(false);
  const recorrente = modo === 'mensal' || modo === 'semanal' || modo === 'diaria';
  const [erro, setErro] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  // "continuar adicionando": depois de salvar, limpa valor e descrição e já deixa pronto para o próximo
  const CHAVE_CONTINUAR = 'saldo-diario:continuar-adicionando';
  const [continuar, setContinuar] = useState(() => {
    try {
      return localStorage.getItem(CHAVE_CONTINUAR) === '1';
    } catch {
      return false;
    }
  });
  const [ultimos, setUltimos] = useState<string[]>([]);
  const campoValor = useRef<HTMLInputElement>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (salvando) return; // evita lançar duas vezes com cliques repetidos
    const centavos = parseValor(valor);
    if (centavos === null || centavos <= 0) return setErro('informe um valor maior que zero, ex.: 437,00');
    if (!data) return setErro('informe a data.');
    if (tipo === 'cartao' && !cartao)
      return setErro(cartoes.length ? 'escolha o cartão da compra.' : 'cadastre um cartão antes de lançar um gasto de cartão.');
    if (modo === 'parcelada' && (!Number.isInteger(parcelas) || parcelas < 2 || parcelas > 120)) {
      return setErro('parcelas: de 2 a 120.');
    }
    if (recorrente && ate && ate < data) return setErro('a data final precisa ser depois do início.');
    if (modo === 'parcelada' && centavos < parcelas) return setErro('o valor total é menor que o número de parcelas.');
    const repeticao: Repeticao =
      modo === 'unica' ? { kind: 'unica' } : modo === 'parcelada' ? { kind: 'parcelada', parcelas } : ate ? { kind: modo, ate } : { kind: modo };
    const lanc: Lancamento = {
      id: existente?.id ?? novoId(),
      criadoEm: existente?.criadoEm ?? new Date().toISOString(),
      excecoes: existente?.excecoes,
      tipo,
      valorCentavos: centavos,
      descricao: descricao.trim(),
      dataInicio: data,
      repeticao,
      ...(tagsSel.length ? { tags: tagsSel } : {}),
      ...(cartao ? { cartaoId: cartao.id } : {}),
    };
    // recorrente aberto a partir de um dia: pergunta se muda só esta, esta e as próximas, ou todas
    if (existente && ocorrencia && editavelPorOcorrencia(existente)) {
      setPendente(lanc);
      return;
    }
    setSalvando(true);
    await salvar(lanc);
    if (continuar && !existente) {
      setUltimos((u) => [`${formatar(centavos)}${descricao.trim() ? ` · ${descricao.trim()}` : ''}`, ...u].slice(0, 3));
      setValor('');
      setDescricao('');
      setTagsSel([]);
      setModo('unica');
      setErro('');
      setSalvando(false);
      campoValor.current?.focus();
      return;
    }
    onFechar();
  };

  const aplicar = async (escopo: EscopoEdicao) => {
    if (!pendente || !existente || !ocorrencia || salvando) return;
    setSalvando(true);
    // em "todas", se o valor não foi mexido, mantém o valor da regra (e não o valor próprio deste dia)
    const editado =
      escopo === 'todas' && pendente.valorCentavos === valorInicial ? { ...pendente, valorCentavos: existente.valorCentavos } : pendente;
    const r = editarOcorrencia(existente, editado, ocorrencia, escopo, novoId);
    for (const l of r.salvar) await salvar(l);
    for (const idx of r.excluir) await excluirLancamento(idx);
    onFechar();
  };

  if (pendente && ocorrencia) {
    const opcao =
      'w-full rounded-xl border-2 border-violet-600/80 px-4 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-600 hover:text-white dark:border-violet-500/80 dark:text-violet-400 dark:hover:bg-violet-500 dark:hover:text-white';
    return (
      <Modal titulo="editar repetições" onFechar={() => setPendente(null)}>
        <p className="mb-1 text-sm font-medium">{pendente.descricao || ROTULOS[pendente.tipo]} · {formatar(pendente.valorCentavos)}</p>
        <p className="mb-5 text-sm text-zinc-500">este lançamento se repete. aplicar a mudança em:</p>
        <div className="space-y-2.5">
          <button className={opcao} disabled={salvando} onClick={() => aplicar('esta')}>somente esta ({dataBR(ocorrencia.dataCompra ?? ocorrencia.data)})</button>
          <button className={opcao} disabled={salvando} onClick={() => aplicar('proximas')}>esta e as próximas</button>
          <button className={opcao} disabled={salvando} onClick={() => aplicar('todas')}>todas</button>
          <button className="w-full py-2 text-sm font-semibold text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white" onClick={() => setPendente(null)}>
            voltar
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal titulo={existente ? 'editar lançamento' : 'novo lançamento'} onFechar={onFechar}>
      <form onSubmit={enviar} className="space-y-4">
        <div>
          <span className={label}>tipo</span>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {TIPOS.map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setTipo(t)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium ${
                  tipo === t ? 'border-violet-500 bg-violet-500/10' : 'border-zinc-300 dark:border-zinc-700'
                }`}
              >
                <Bolinha tipo={t} /> {ROTULOS[t].replace(/s$/, '')}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={label}>{modo === 'parcelada' ? 'valor total (R$)' : 'valor (R$)'}</span>
            <input className={`${input} num`} inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} autoFocus ref={campoValor} />
          </label>
          <label>
            <span className={label}>{cartao ? (modo === 'unica' ? 'data da compra' : 'primeira compra') : modo === 'unica' ? 'data' : 'primeira data'}</span>
            <CampoData value={data} onChange={setData} />
          </label>
        </div>
        {tipo === 'cartao' && cartoes.length === 0 && (
          <div className="space-y-3 rounded-xl border border-sky-500/50 bg-sky-500/5 p-3">
            <p className="text-sm">
              <strong>cadastre um cartão primeiro.</strong>{' '}
              <span className="text-zinc-500">com o fechamento e o vencimento, o gasto cai no dia certo da fatura.</span>
            </p>
            <div className="grid grid-cols-[1fr_88px_88px] gap-2">
              <label>
                <span className={label}>nome</span>
                <input className={input} placeholder="ex.: nubank" value={novoCartao.nome} onChange={(e) => setNovoCartao({ ...novoCartao, nome: e.target.value })} />
              </label>
              <label>
                <span className={label}>fecha dia</span>
                <input className={`${input} num`} inputMode="numeric" placeholder="11" value={novoCartao.fech} onChange={(e) => setNovoCartao({ ...novoCartao, fech: e.target.value })} />
              </label>
              <label>
                <span className={label}>vence dia</span>
                <input className={`${input} num`} inputMode="numeric" placeholder="18" value={novoCartao.venc} onChange={(e) => setNovoCartao({ ...novoCartao, venc: e.target.value })} />
              </label>
            </div>
            {erroCartao && <p className="text-sm text-red-500">{erroCartao}</p>}
            <button type="button" className={`${btnSec} w-full`} onClick={criarCartao}>adicionar cartão</button>
          </div>
        )}
        {tipo === 'cartao' && cartoes.length > 0 && (
          <div>
            <label className="block">
              <span className={label}>cartão</span>
              <select className={input} value={cartao ? cartaoId : ''} onChange={(e) => setCartaoId(e.target.value)} required>
                {!cartao && <option value="" disabled>escolha o cartão</option>}
                {cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome} (fecha {c.diaFechamento}, vence {c.diaVencimento})</option>)}
              </select>
            </label>
            {cartao && data && (
              <p className="mt-1.5 text-xs text-sky-600 dark:text-sky-400">
                entra na fatura que vence em <strong className="num">{dataBR(vencimentoDaCompra(cartao, data))}</strong>
                {modo !== 'unica' && ' (e as próximas, uma por fatura)'}
              </p>
            )}
          </div>
        )}
        <label className="block">
          <span className={label}>descrição</span>
          <input className={input} placeholder="ex.: fatura do cartão" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>
        <div>
          <span className={label}>tags</span>
          {todasTags.length ? (
            <div className="flex flex-wrap gap-1.5">
              {[...todasTags].sort((a, b) => a.nome.localeCompare(b.nome)).map((t) => (
                <TagChip
                  key={t.id}
                  nome={t.nome}
                  cor={t.cor}
                  ativo={tagsSel.includes(t.id)}
                  onClick={() => setTagsSel((xs) => (xs.includes(t.id) ? xs.filter((x) => x !== t.id) : [...xs, t.id]))}
                />
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">nenhuma tag ainda — crie na aba tags.</p>
          )}
        </div>
        <div className="relative">
          <span className={label}>repetir</span>
          <button
            type="button"
            className={`${input} flex items-center justify-between text-left`}
            aria-haspopup="listbox"
            aria-expanded={menuRep}
            onClick={() => setMenuRep((v) => !v)}
          >
            <span>{REPETICOES.find((r) => r.kind === modo)!.titulo}</span>
            <span className="text-zinc-400">▾</span>
          </button>
          {menuRep && (
            <ul
              role="listbox"
              className="mt-1 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
            >
              {REPETICOES.map((r) => (
                <li key={r.kind} role="option" aria-selected={modo === r.kind}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 border-b border-zinc-200 px-4 py-3 text-left last:border-0 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                    onClick={() => {
                      setModo(r.kind);
                      setMenuRep(false);
                    }}
                  >
                    <span className="flex-1">
                      <span className="block text-sm font-semibold">{r.titulo}</span>
                      <span className="block text-xs text-zinc-500">{r.descricao}</span>
                    </span>
                    {modo === r.kind && <span className="text-violet-500">✓</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {recorrente && (
            <label className="mt-3 block">
              <span className={label}>até (opcional — em branco = sem fim)</span>
              <CampoData value={ate} onChange={setAte} vazio />
            </label>
          )}
          {modo === 'parcelada' && (
            <label className="mt-3 block">
              <span className={label}>número de parcelas (uma por mês)</span>
              <input className={`${input} num`} type="number" min={2} max={120} value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))} />
              {(() => {
                const total = parseValor(valor);
                if (!total || !Number.isInteger(parcelas) || parcelas < 2) return null;
                const primeira = valorParcela(total, parcelas, 0);
                const ultima = valorParcela(total, parcelas, parcelas - 1);
                return (
                  <span className="mt-1 block text-xs text-zinc-500">
                    {parcelas}x de {formatar(ultima)}
                    {primeira !== ultima && ` (a primeira de ${formatar(primeira)})`}
                  </span>
                );
              })()}
            </label>
          )}
        </div>
        {erro && <p className="text-sm text-red-500">{erro}</p>}
        {ultimos.length > 0 && (
          <div className="rounded-lg bg-violet-500/10 px-3 py-2 text-xs text-violet-700 dark:text-violet-300" role="status">
            {ultimos.map((u, i) => (
              <p key={i} className={i ? 'opacity-60' : ''}>✓ lançado: {u}</p>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 pt-2">
          {existente ? (
            <button
              type="button"
              className={btnPerigo}
              onClick={async () => {
                if (existente.repeticao.kind !== 'unica' && !confirmando) return setConfirmando(true);
                await excluir(existente.id);
                onFechar();
              }}
            >
              {confirmando ? 'confirmar: excluir todas as ocorrências' : 'excluir'}
            </button>
          ) : (
            <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-zinc-500">
              <input
                type="checkbox"
                className="h-4 w-4 accent-violet-600"
                checked={continuar}
                onChange={(e) => {
                  setContinuar(e.target.checked);
                  try {
                    localStorage.setItem(CHAVE_CONTINUAR, e.target.checked ? '1' : '0');
                  } catch {
                    /* sem armazenamento: vale só nesta sessão */
                  }
                }}
              />
              continuar adicionando
            </label>
          )}
          <div className="flex gap-2">
            <button type="button" className={btnSec} onClick={onFechar}>{ultimos.length ? 'fechar' : 'cancelar'}</button>
            <button type="submit" className={btnPrim} disabled={salvando || (tipo === 'cartao' && cartoes.length === 0)}>salvar</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
