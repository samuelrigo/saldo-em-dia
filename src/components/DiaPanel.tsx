import { useState } from 'react';
import type { Dia, Lancamento, Ocorrencia } from '../core/types';
import { encerrarAntesDe } from '../core/expandir';
import { ROTULOS } from '../core/types';
import { formatar, paraInput, parseValor } from '../core/money';
import { ajustarPrevisao, previsaoDiaria, previsaoPadrao } from '../core/projetar';
import { dataBR, hoje } from '../core/dates';
import { useStore } from '../store';
import { Bolinha, CampoData, IconePrevisao, Modal, TagChip, btnPrim, btnSec, input, label } from './ui';

interface Props {
  dia: Dia;
  onEditar: (l: Lancamento, o: Ocorrencia) => void;
  onNovo: (data: string) => void;
  onFechar: () => void;
}

const REP_CURTO: Partial<Record<Lancamento['repeticao']['kind'], string>> = { mensal: 'todo mês', semanal: 'toda semana', diaria: 'todo dia' };

export function DiaPanel({ dia, onEditar, onNovo, onFechar }: Props) {
  const lancamentos = useStore((s) => s.lancamentos);
  const salvar = useStore((s) => s.salvarLancamento);
  const listaTags = useStore((s) => s.tags);
  const cartoes = new Map(useStore((s) => s.cartoes).map((c) => [c.id, c]));
  const tags = new Map(listaTags.map((t) => [t.id, t]));
  const porId = new Map(lancamentos.map((l) => [l.id, l]));

  const excluirLanc = useStore((s) => s.excluirLancamento);

  const [excluindo, setExcluindo] = useState<{ l: Lancamento; o: Ocorrencia } | null>(null);

  if (excluindo) {
    const { l, o } = excluindo;
    const recorrente = l.repeticao.kind !== 'unica';
    const fim = () => setExcluindo(null);
    const opcao = 'w-full rounded-xl border-2 border-red-600/80 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-600 hover:text-white dark:border-red-500/80 dark:text-red-400 dark:hover:bg-red-500 dark:hover:text-white';
    return (
      <Modal titulo={recorrente ? 'excluir repetições' : 'excluir lançamento'} onFechar={fim}>
        <p className="mb-1 text-sm font-medium">{o.descricao || ROTULOS[o.tipo]} · {formatar(o.valorCentavos)}</p>
        <p className="mb-5 text-sm text-zinc-500">essa ação não pode ser desfeita.</p>
        <div className="space-y-2.5">
          {recorrente ? (
            <>
              <button
                className={opcao}
                onClick={async () => {
                  await salvar({ ...l, excecoes: { ...l.excecoes, [o.data]: null } });
                  fim();
                }}
              >
                excluir somente esta
              </button>
              <button
                className={opcao}
                onClick={async () => {
                  const novo = encerrarAntesDe(l, o.dataCompra ?? o.data, o.parcela?.n);
                  if (novo) await salvar(novo);
                  else await excluirLanc(l.id);
                  fim();
                }}
              >
                excluir esta e as próximas
              </button>
              <button
                className={opcao}
                onClick={async () => {
                  await excluirLanc(l.id);
                  fim();
                }}
              >
                excluir todas
              </button>
            </>
          ) : (
            <button
              className={opcao}
              onClick={async () => {
                await excluirLanc(l.id);
                fim();
              }}
            >
              excluir
            </button>
          )}
          <button className="w-full py-2 text-sm font-semibold text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white" onClick={fim}>
            cancelar
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal titulo={`lançamentos de ${dataBR(dia.data)}`} onFechar={onFechar}>
      {dia.ocorrencias.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-500">nenhum lançamento neste dia.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {dia.ocorrencias.map((o) => {
            const l = porId.get(o.lancamentoId);
            return (
              <li key={`${o.lancamentoId}-${o.data}`} className="flex items-center gap-3 py-3">
                <Bolinha tipo={o.tipo} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{o.descricao || ROTULOS[o.tipo]}</p>
                  {o.tags?.length ? (
                    <div className="my-1 flex flex-wrap gap-1">
                      {o.tags.map((id) => tags.get(id)).filter((t) => t !== undefined).map((t) => <TagChip key={t.id} nome={t.nome} cor={t.cor} />)}
                    </div>
                  ) : null}
                  <p className="text-xs text-zinc-500">
                    {ROTULOS[o.tipo]}
                    {o.parcela && ` · parcela ${o.parcela.n}/${o.parcela.total}`}
                    {o.dataCompra && ` · compra em ${dataBR(o.dataCompra).slice(0, 5)}${o.cartaoId && cartoes.get(o.cartaoId) ? ` no ${cartoes.get(o.cartaoId)!.nome}` : ''}`}
                    {l && REP_CURTO[l.repeticao.kind] && ` · ${REP_CURTO[l.repeticao.kind]}`}
                  </p>
                </div>
                <span className="num text-sm font-medium">{formatar(o.valorCentavos)}</span>
                {l && (
                  <div className="flex gap-1">
                    <button className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" onClick={() => onEditar(l, o)}>
                      editar
                    </button>
                    <button
                      className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                                            onClick={() => setExcluindo({ l, o })}
                    >
                      excluir
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {dia.data >= hoje() ? (
        <AjustePrevisao data={dia.data} descontada={dia.previsaoCentavos} />
      ) : null}
      <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <span className="text-sm text-zinc-500">
          saldo no fim do dia: <strong className="num text-zinc-900 dark:text-zinc-100">{formatar(dia.saldoCentavos)}</strong>
        </span>
        <button className={btnPrim} onClick={() => onNovo(dia.data)}>+ adicionar</button>
      </div>
    </Modal>
  );
}

/**
 * Muda a previsão de diário deste dia (e, se quiser, dos próximos até uma data):
 * serve para testar "se eu comprar isso e segurar os gastos nos próximos dias, o saldo volta?".
 */
function AjustePrevisao({ data, descontada }: { data: string; descontada: number }) {
  const config = useStore((s) => s.config);
  const salvarConfig = useStore((s) => s.salvarConfig);
  const padrao = previsaoPadrao(config, data);
  const atual = previsaoDiaria(config, data);
  const ajustada = config.previsao?.ajustes?.[data] !== undefined;
  const [valor, setValor] = useState(paraInput(atual));
  const [ate, setAte] = useState(data);
  const [erro, setErro] = useState('');
  if (!padrao && !ajustada && !config.previsao?.itens.length) return null;

  const aplicar = (centavos: number | null) => {
    if (ate < data) return setErro('a data final precisa ser depois deste dia.');
    setErro('');
    salvarConfig(ajustarPrevisao(config, data, ate, centavos, hoje()));
    if (centavos !== null) setValor(paraInput(centavos));
    else setValor(paraInput(padrao));
  };

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-pink-500/40 bg-pink-500/5 p-3">
      <p className="flex items-center gap-2 text-sm">
        <IconePrevisao /> <strong>previsão de diário</strong>
        <span className="text-zinc-500">
          padrão {formatar(padrao)}/dia{ajustada && <> · neste dia <strong className="num text-pink-600 dark:text-pink-400">{formatar(atual)}</strong></>}
          {descontada !== atual && <> · descontado {formatar(descontada)}</>}
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className={label}>valor por dia (R$)</span>
          <input className={`${input} num`} inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} />
        </label>
        <label>
          <span className={label}>de {dataBR(data).slice(0, 5)} até</span>
          <CampoData value={ate} onChange={setAte} />
        </label>
      </div>
      {erro && <p className="text-sm text-red-500">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btnSec}
          onClick={() => {
            const c = parseValor(valor);
            if (c === null || c < 0) return setErro('informe um valor, ex.: 5,00 (ou 0).');
            aplicar(c);
          }}
        >
          aplicar
        </button>
        <button type="button" className={btnSec} onClick={() => aplicar(0)}>não vou gastar (zerar)</button>
        <button type="button" className={btnSec} onClick={() => aplicar(null)}>voltar ao padrão</button>
      </div>
    </div>
  );
}
