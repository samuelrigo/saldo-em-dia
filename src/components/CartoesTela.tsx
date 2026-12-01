import { useState } from 'react';
import type { Cartao } from '../core/types';
import { vencimentoDaCompra } from '../core/cartao';
import { dataBR, hoje } from '../core/dates';
import { novoId, useStore } from '../store';
import { Modal, btnPerigo, btnPrim, btnSec, input, label } from './ui';
import { ICONES } from './Menu';

export function CartoesTela() {
  const cartoes = useStore((s) => s.cartoes);
  const [editando, setEditando] = useState<Cartao | 'novo' | null>(null);
  const h = hoje();

  return (
    <section className="mx-auto max-w-2xl space-y-4 px-3 sm:px-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">seus cartões</h2>
        <button className={btnPrim} onClick={() => setEditando('novo')}>+ novo cartão</button>
      </div>

      {cartoes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
          cadastre seus cartões com o dia de fechamento e de vencimento. assim, cada compra no cartão cai automaticamente no dia em que a fatura vence.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {[...cartoes].sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => (
            <li key={c.id}>
              <button
                className="w-full rounded-xl border border-zinc-200 p-4 text-left transition hover:border-sky-500/60 hover:bg-sky-500/5 dark:border-zinc-800"
                onClick={() => setEditando(c)}
              >
                <span className="flex items-center gap-2 font-semibold text-sky-600 dark:text-sky-400">{ICONES.cartoes} <span className="text-zinc-900 dark:text-zinc-100">{c.nome}</span></span>
                <span className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <span><span className="block text-xs text-zinc-500">fecha dia</span><span className="num font-medium">{c.diaFechamento}</span></span>
                  <span><span className="block text-xs text-zinc-500">vence dia</span><span className="num font-medium">{c.diaVencimento}</span></span>
                </span>
                <span className="mt-3 block text-xs text-zinc-500">comprando hoje, paga em <strong className="num text-zinc-700 dark:text-zinc-300">{dataBR(vencimentoDaCompra(c, h))}</strong></span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editando && <CartaoModal cartao={editando === 'novo' ? undefined : editando} onFechar={() => setEditando(null)} />}
    </section>
  );
}

function CartaoModal({ cartao, onFechar }: { cartao?: Cartao; onFechar: () => void }) {
  const { lancamentos, salvarCartao, excluirCartao } = useStore();
  const [nome, setNome] = useState(cartao?.nome ?? '');
  const [fech, setFech] = useState(String(cartao?.diaFechamento ?? ''));
  const [venc, setVenc] = useState(String(cartao?.diaVencimento ?? ''));
  const [erro, setErro] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const emUso = cartao ? lancamentos.filter((l) => l.cartaoId === cartao.id).length : 0;
  const dia = (s: string) => (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 ? +s : null);
  const previa = dia(fech) && dia(venc) ? vencimentoDaCompra({ diaFechamento: dia(fech)!, diaVencimento: dia(venc)! }, hoje()) : null;

  return (
    <Modal titulo={cartao ? 'editar cartão' : 'novo cartão'} onFechar={onFechar}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = dia(fech), v = dia(venc);
          if (!nome.trim()) return setErro('dê um nome para o cartão.');
          if (!f || !v) return setErro('os dias precisam ser de 1 a 31.');
          await salvarCartao({ id: cartao?.id ?? novoId(), criadoEm: cartao?.criadoEm ?? new Date().toISOString(), nome: nome.trim(), diaFechamento: f, diaVencimento: v });
          onFechar();
        }}
      >
        <label className="block">
          <span className={label}>nome</span>
          <input className={input} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: nubank" autoFocus maxLength={30} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={label}>dia do fechamento</span>
            <input className={`${input} num`} inputMode="numeric" value={fech} onChange={(e) => setFech(e.target.value)} placeholder="10" />
          </label>
          <label>
            <span className={label}>dia do vencimento</span>
            <input className={`${input} num`} inputMode="numeric" value={venc} onChange={(e) => setVenc(e.target.value)} placeholder="18" />
          </label>
        </div>
        <p className="text-xs text-zinc-500">
          compras até o dia do fechamento entram na fatura que fecha nele; a partir do dia seguinte, vão para a próxima.
          {previa && <> uma compra hoje seria paga em <strong className="num text-zinc-700 dark:text-zinc-300">{dataBR(previa)}</strong>.</>}
        </p>
        {erro && <p className="text-sm text-red-500">{erro}</p>}
        <div className="flex items-center justify-between gap-2">
          {cartao ? (
            <button
              type="button"
              className={btnPerigo}
              onClick={async () => {
                if (emUso && !confirmando) return setConfirmando(true);
                await excluirCartao(cartao.id);
                onFechar();
              }}
            >
              {confirmando ? `confirmar: ${emUso} compra(s) passam a cair na data da compra` : 'excluir'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={btnSec} onClick={onFechar}>cancelar</button>
            <button type="submit" className={btnPrim}>salvar</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
