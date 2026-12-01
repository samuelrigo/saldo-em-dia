import { useState } from 'react';
import type { DivisorPrevisao, ItemPrevisao } from '../core/types';
import { formatar, paraInput, parseValor } from '../core/money';
import { previsaoDiaria } from '../core/projetar';
import { hoje } from '../core/dates';
import { novoId, useStore } from '../store';
import { IconePrevisao, Modal, btnPerigo, btnPrim, btnSec, input, label } from './ui';

const DIVISORES: { valor: DivisorPrevisao; nome: string }[] = [
  { valor: 'mes', nome: 'dias de cada mês (28 a 31)' },
  { valor: 30, nome: '30 dias' },
  { valor: 31, nome: '31 dias' },
];

export function PrevisaoTela() {
  const { config, salvarConfig } = useStore();
  const previsao = config.previsao ?? { itens: [], divisor: 30 as DivisorPrevisao };
  const [editando, setEditando] = useState<ItemPrevisao | 'novo' | null>(null);
  const total = previsao.itens.reduce((s, i) => s + i.valorCentavos, 0);
  const porDia = previsaoDiaria({ ...config, previsao }, hoje());

  const salvar = (p: typeof previsao) => salvarConfig({ ...config, previsao: p });

  return (
    <section className="mx-auto max-w-2xl space-y-5 px-3 sm:px-6">
      <div className="flex items-start gap-3 rounded-xl border border-pink-500/40 bg-pink-500/5 p-4">
        <IconePrevisao />
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          cadastre quanto você costuma gastar por mês no dia a dia (mercado, gasolina, lanche…). o app divide pelo número de dias e desconta esse valor
          do saldo <strong>de hoje em diante</strong>. quando você lança um diário de verdade, ele abate a previsão daquele dia.
        </p>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">gastos mensais previstos</h2>
          <button className={btnPrim} onClick={() => setEditando('novo')}>+ adicionar</button>
        </div>
        {previsao.itens.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 p-5 text-center text-sm text-zinc-500 dark:border-zinc-700">nenhum gasto mensal cadastrado.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {previsao.itens.map((i) => (
              <li key={i.id}>
                <button className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900" onClick={() => setEditando(i)}>
                  <span className="text-sm">{i.descricao || 'sem descrição'}</span>
                  <span className="num text-sm font-medium">{formatar(i.valorCentavos)}<span className="text-xs text-zinc-500">/mês</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500">total por mês</span>
          <span className="num font-medium">{formatar(total)}</span>
        </div>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span className="whitespace-nowrap text-zinc-500">dividido por</span>
          <select
            className={`${input} max-w-64`}
            value={String(previsao.divisor)}
            onChange={(e) => salvar({ ...previsao, divisor: e.target.value === 'mes' ? 'mes' : (Number(e.target.value) as 30 | 31) })}
          >
            {DIVISORES.map((d) => <option key={d.valor} value={String(d.valor)}>{d.nome}</option>)}
          </select>
        </label>
        <div className="flex items-end justify-between border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <span className="text-sm font-semibold">previsão por dia</span>
          <span className="num text-2xl font-bold text-pink-600 dark:text-pink-400">{formatar(porDia)}</span>
        </div>
        {previsao.divisor === 'mes' && <p className="text-xs text-zinc-500">valor deste mês; nos meses de 28 ou 31 dias o diário muda um pouco.</p>}
      </div>

      {editando && (
        <ItemModal
          item={editando === 'novo' ? undefined : editando}
          onFechar={() => setEditando(null)}
          onSalvar={(item) => {
            const outros = previsao.itens.filter((x) => x.id !== item.id);
            const idx = previsao.itens.findIndex((x) => x.id === item.id);
            const itens = idx >= 0 ? previsao.itens.map((x) => (x.id === item.id ? item : x)) : [...outros, item];
            return salvar({ ...previsao, itens });
          }}
          onExcluir={(id) => salvar({ ...previsao, itens: previsao.itens.filter((x) => x.id !== id) })}
        />
      )}
    </section>
  );
}

function ItemModal({ item, onFechar, onSalvar, onExcluir }: {
  item?: ItemPrevisao;
  onFechar: () => void;
  onSalvar: (i: ItemPrevisao) => Promise<void>;
  onExcluir: (id: string) => Promise<void>;
}) {
  const [valor, setValor] = useState(item ? paraInput(item.valorCentavos) : '');
  const [descricao, setDescricao] = useState(item?.descricao ?? '');
  const [erro, setErro] = useState('');
  return (
    <Modal titulo={item ? 'editar gasto mensal' : 'novo gasto mensal'} onFechar={onFechar}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const v = parseValor(valor);
          if (!v || v <= 0) return setErro('informe um valor maior que zero.');
          await onSalvar({ id: item?.id ?? novoId(), descricao: descricao.trim(), valorCentavos: v });
          onFechar();
        }}
      >
        <label className="block">
          <span className={label}>valor por mês (R$)</span>
          <input className={`${input} num`} inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} autoFocus />
        </label>
        <label className="block">
          <span className={label}>descrição</span>
          <input className={input} placeholder="ex.: mercado, gasolina" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>
        {erro && <p className="text-sm text-red-500">{erro}</p>}
        <div className="flex items-center justify-between gap-2">
          {item ? <button type="button" className={btnPerigo} onClick={async () => { await onExcluir(item.id); onFechar(); }}>excluir</button> : <span />}
          <div className="flex gap-2">
            <button type="button" className={btnSec} onClick={onFechar}>cancelar</button>
            <button type="submit" className={btnPrim}>salvar</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
