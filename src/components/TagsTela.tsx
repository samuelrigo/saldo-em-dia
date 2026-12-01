import type { Dia, Tag } from '../core/types';
import { AREAS } from '../core/types';
import { totaisPorTag } from '../core/resumo';
import { formatar } from '../core/money';
import { nomeMes } from '../core/dates';
import { TagChip, btnPrim } from './ui';

interface Props {
  mes: string;
  dias: Dia[];
  tags: Tag[];
  onNova: () => void;
  onEditar: (t: Tag) => void;
}

export function TagsTela({ mes, dias, tags, onNova, onEditar }: Props) {
  const totais = totaisPorTag(dias);
  const linhas = [...tags]
    .map((t) => ({ tag: t, r: totais.get(t.id) ?? { entradas: 0, gastos: 0, economias: 0, qtd: 0 } }))
    .sort((a, b) => b.r.gastos - a.r.gastos || a.tag.nome.localeCompare(b.tag.nome));
  const semTag = totais.get(null);
  const maior = Math.max(1, ...linhas.map((l) => l.r.gastos), semTag?.gastos ?? 0);

  return (
    <section className="mx-auto max-w-3xl space-y-4 px-3 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">gastos por tag em {nomeMes(mes)}</h2>
        <button className={btnPrim} onClick={onNova}>+ nova tag</button>
      </div>

      {tags.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
          crie tags como <strong>mercado</strong>, <strong>moradia</strong> ou <strong>casamento</strong> e marque os lançamentos com elas para ver quanto vai para cada coisa.
        </div>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {linhas.map(({ tag, r }) => (
            <li key={tag.id}>
              <button className="w-full px-4 py-3 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900" onClick={() => onEditar(tag)}>
                <div className="flex items-center gap-3">
                  <TagChip nome={tag.nome} cor={tag.cor} />
                  {tag.ignorar.length > 0 && (
                    <span className="truncate text-[11px] text-zinc-500" title={tag.ignorar.map((a) => AREAS.find((x) => x.area === a)!.nome).join(', ')}>
                      fora de: {tag.ignorar.map((a) => AREAS.find((x) => x.area === a)!.nome.toLowerCase()).join(', ')}
                    </span>
                  )}
                  <span className="ml-auto text-xs text-zinc-500">{r.qtd ? `${r.qtd} mov.` : 'sem movimentos'}</span>
                  <span className="num w-28 text-right text-sm font-semibold">{formatar(r.gastos)}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div className="h-full rounded-full" style={{ width: `${(r.gastos / maior) * 100}%`, backgroundColor: tag.cor }} />
                </div>
                {(r.entradas > 0 || r.economias > 0) && (
                  <div className="num mt-1 flex gap-3 text-[11px] text-zinc-500">
                    {r.entradas > 0 && <span>entradas {formatar(r.entradas)}</span>}
                    {r.economias > 0 && <span>economias {formatar(r.economias)}</span>}
                  </div>
                )}
              </button>
            </li>
          ))}
          {semTag && (
            <li className="px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="text-sm text-zinc-500">sem tag</span>
                <span className="ml-auto text-xs text-zinc-500">{semTag.qtd} mov.</span>
                <span className="num w-28 text-right text-sm font-semibold">{formatar(semTag.gastos)}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div className="h-full rounded-full bg-zinc-400" style={{ width: `${(semTag.gastos / maior) * 100}%` }} />
              </div>
            </li>
          )}
        </ul>
      )}
      <p className="text-xs text-zinc-500">gastos = saídas + diários + cartão. um lançamento com duas tags conta nas duas.</p>
    </section>
  );
}
