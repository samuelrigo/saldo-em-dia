import { useState } from 'react';
import type { AreaCalculo, Tag } from '../core/types';
import { AREAS, CORES_TAG } from '../core/types';
import { novoId, useStore } from '../store';
import { Modal, TagChip, btnPerigo, btnPrim, btnSec, input, label } from './ui';

export function TagModal({ existente, onFechar }: { existente?: Tag; onFechar: () => void }) {
  const { tags, lancamentos, salvarTag, excluirTag } = useStore();
  const [nome, setNome] = useState(existente?.nome ?? '');
  const [cor, setCor] = useState(existente?.cor ?? CORES_TAG[tags.length % CORES_TAG.length].hex);
  const [ignorar, setIgnorar] = useState<AreaCalculo[]>(existente?.ignorar ?? []);
  const [avancado, setAvancado] = useState((existente?.ignorar.length ?? 0) > 0);
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState('');
  const emUso = existente ? lancamentos.filter((l) => l.tags?.includes(existente.id)).length : 0;

  const alternar = (a: AreaCalculo) => setIgnorar((xs) => (xs.includes(a) ? xs.filter((x) => x !== a) : [...xs, a]));

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = nome.trim();
    if (!n) return setErro('dê um nome para a tag.');
    if (tags.some((t) => t.id !== existente?.id && t.nome.toLowerCase() === n.toLowerCase())) return setErro('já existe uma tag com esse nome.');
    await salvarTag({ id: existente?.id ?? novoId(), criadoEm: existente?.criadoEm ?? new Date().toISOString(), nome: n, cor, ignorar });
    onFechar();
  };

  return (
    <Modal titulo={existente ? 'editar tag' : 'nova tag'} onFechar={onFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <label className="block">
          <span className={label}>nome</span>
          <input className={input} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: mercado, moradia, casamento" autoFocus maxLength={30} />
        </label>
        <div>
          <span className={label}>cor</span>
          <div className="flex flex-wrap gap-2">
            {CORES_TAG.map((c) => (
              <button
                key={c.hex}
                type="button"
                title={c.nome}
                aria-label={c.nome}
                aria-pressed={cor === c.hex}
                onClick={() => setCor(c.hex)}
                className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-white transition dark:ring-offset-zinc-900 ${cor === c.hex ? 'ring-2 ring-zinc-900 dark:ring-white' : ''}`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
          <div className="mt-3"><TagChip nome={nome.trim() || 'prévia'} cor={cor} /></div>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800">
          <button type="button" className="flex w-full items-center justify-between px-4 py-3 text-left" onClick={() => setAvancado((v) => !v)} aria-expanded={avancado}>
            <span>
              <span className="block text-sm font-semibold">onde essa tag conta</span>
              <span className="block text-xs text-zinc-500">
                {ignorar.length ? `fora de ${ignorar.length} cálculo(s)` : 'entra em todos os cálculos'}
              </span>
            </span>
            <span className="text-zinc-400">{avancado ? '▴' : '▾'}</span>
          </button>
          {avancado && (
            <ul className="border-t border-zinc-200 px-4 py-2 dark:border-zinc-800">
              {AREAS.map(({ area, nome: n, explicacao }) => {
                const conta = !ignorar.includes(area);
                return (
                  <li key={area} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      <span className="block text-sm">{n}</span>
                      <span className="block text-xs text-zinc-500">{explicacao}</span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={conta}
                      aria-label={`${n}: ${conta ? 'conta' : 'ignora'}`}
                      onClick={() => alternar(area)}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition ${conta ? 'bg-violet-600' : 'bg-zinc-300 dark:bg-zinc-700'}`}
                    >
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${conta ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                  </li>
                );
              })}
              <li className="pt-1 pb-2 text-xs text-zinc-500">
                ex.: uma tag "reembolsável" fora do saldo e do custo de vida para gastos que outra pessoa vai te devolver.
              </li>
            </ul>
          )}
        </div>

        {erro && <p className="text-sm text-red-500">{erro}</p>}
        <div className="flex items-center justify-between gap-2 pt-2">
          {existente ? (
            <button
              type="button"
              className={btnPerigo}
              onClick={async () => {
                if (emUso && !confirmando) return setConfirmando(true);
                await excluirTag(existente.id);
                onFechar();
              }}
            >
              {confirmando ? `confirmar: tirar de ${emUso} lançamento(s) e excluir` : 'excluir'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={btnSec} onClick={onFechar}>cancelar</button>
            <button type="submit" className={btnPrim}>{existente ? 'salvar' : 'criar tag'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
