import { useState } from 'react';
import type { ReactNode } from 'react';
import { ICONES, type Tela } from './Menu';
import { Modal, btnPrim, btnSec, input, label } from './ui';

export interface Conta {
  email: string;
  nome: string;
}

interface Props {
  conta?: Conta;
  onTela: (t: Tela) => void;
  onConfig: () => void;
  onSair?: () => void;
  /** devolve null se deu certo, ou a mensagem de erro */
  onEditarPerfil?: (nome: string, novaSenha?: string) => Promise<string | null>;
}

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const icPerfil = svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" /></>);
const icSair = svg(<><path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" /><path d="M14 17l5-5-5-5M19 12H9" /></>);
const seta = <span className="ml-auto text-zinc-400" aria-hidden>›</span>;

/** Tela de menu: quem está logado, atalhos e sair. */
export function MenuTela({ conta, onTela, onConfig, onSair, onEditarPerfil }: Props) {
  const [editando, setEditando] = useState(false);
  const linha = 'flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900';

  return (
    <section className="mx-auto max-w-2xl space-y-5 px-3 sm:px-6">
      <div className="pt-2">
        {conta ? (
          <>
            <h2 className="text-3xl font-bold">{conta.nome}</h2>
            <p className="mt-1 text-sm text-zinc-500">{conta.email}</p>
          </>
        ) : (
          <>
            <h2 className="text-3xl font-bold">saldo em dia</h2>
            <p className="mt-1 text-sm text-zinc-500">{import.meta.env.MODE === 'demo' ? 'demo com dados fictícios' : 'dados só neste navegador'}</p>
          </>
        )}
      </div>

      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {conta && onEditarPerfil && (
          <li><button className={linha} onClick={() => setEditando(true)}>{icPerfil} editar perfil {seta}</button></li>
        )}
        <li className="md:hidden"><button className={linha} onClick={() => onTela('previsao')}>{ICONES.previsao} previsão de diário {seta}</button></li>
        <li className="md:hidden"><button className={linha} onClick={() => onTela('cartoes')}>{ICONES.cartoes} cartões de crédito {seta}</button></li>
        <li className="md:hidden"><button className={linha} onClick={onConfig}>{ICONES.config} configurações {seta}</button></li>
        {onSair && (
          <li><button className={`${linha} text-red-600 dark:text-red-400`} onClick={onSair}>{icSair} sair</button></li>
        )}
      </ul>

      {editando && conta && onEditarPerfil && <EditarPerfil conta={conta} onSalvar={onEditarPerfil} onFechar={() => setEditando(false)} />}
    </section>
  );
}

function EditarPerfil({ conta, onSalvar, onFechar }: { conta: Conta; onSalvar: NonNullable<Props['onEditarPerfil']>; onFechar: () => void }) {
  const [nome, setNome] = useState(conta.nome);
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  return (
    <Modal titulo="editar perfil" onFechar={onFechar}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (salvando) return;
          if (!nome.trim()) return setErro('informe um nome.');
          if (senha && senha.length < 6) return setErro('a senha precisa ter pelo menos 6 caracteres.');
          if (senha !== confirmar) return setErro('as senhas não são iguais.');
          setSalvando(true);
          const falha = await onSalvar(nome.trim(), senha || undefined);
          setSalvando(false);
          if (falha) return setErro(falha);
          onFechar();
        }}
      >
        <label className="block">
          <span className={label}>nome</span>
          <input className={input} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} autoFocus />
        </label>
        <label className="block">
          <span className={label}>e-mail</span>
          <input className={`${input} opacity-60`} value={conta.email} disabled />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={label}>nova senha (opcional)</span>
            <input className={input} type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          <label>
            <span className={label}>confirmar senha</span>
            <input className={input} type="password" autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
          </label>
        </div>
        {erro && <p className="text-sm text-red-500" role="alert">{erro}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSec} onClick={onFechar}>cancelar</button>
          <button type="submit" className={btnPrim} disabled={salvando}>{salvando ? 'salvando…' : 'salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}
