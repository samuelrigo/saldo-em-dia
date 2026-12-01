import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { btnPrim, input, label } from './ui';

/** Só entrar: as contas são criadas pelo administrador no painel do Supabase. */
export function Login({ supabase }: { supabase: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    setEntrando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    setEntrando(false);
    if (error) setErro(error.message === 'Invalid login credentials' ? 'e-mail ou senha incorretos.' : error.message);
  };

  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <form onSubmit={entrar} className="w-full max-w-sm space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-10 w-10" />
          <div>
            <h1 className="text-xl font-bold">saldo em dia</h1>
            <p className="text-sm text-zinc-500">entre com sua conta</p>
          </div>
        </div>
        <label className="block">
          <span className={label}>e-mail</span>
          <input className={input} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </label>
        <label className="block">
          <span className={label}>senha</span>
          <input className={input} type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <p className="text-sm text-red-500" role="alert">{erro}</p>}
        <button type="submit" className={`${btnPrim} w-full py-2.5`} disabled={entrando}>
          {entrando ? 'entrando…' : 'entrar'}
        </button>
      </form>
    </div>
  );
}

/**
 * Primeiro acesso: quem tem `trocar_senha: true` nos metadados da conta precisa
 * criar uma senha própria antes de usar o app.
 */
export function TrocarSenha({ supabase, email, nomeInicial }: { supabase: SupabaseClient; email: string; nomeInicial: string }) {
  const [nome, setNome] = useState(nomeInicial);
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    if (senha.length < 6) return setErro('a senha precisa ter pelo menos 6 caracteres.');
    if (senha !== confirmar) return setErro('as senhas não conferem.');
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: senha, data: { nome: nome.trim(), trocar_senha: false } });
    setSalvando(false);
    if (error)
      setErro(
        error.message.includes('different from the old')
          ? 'a nova senha precisa ser diferente da atual.'
          : error.message.toLowerCase(),
      );
  };

  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <form onSubmit={salvar} className="w-full max-w-sm space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-10 w-10" />
          <div>
            <h1 className="text-xl font-bold">bem-vinda!</h1>
            <p className="text-sm text-zinc-500">crie uma senha só sua para continuar</p>
          </div>
        </div>
        <p className="text-sm text-zinc-500">{email}</p>
        <label className="block">
          <span className={label}>seu nome</span>
          <input className={input} required value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="block">
          <span className={label}>nova senha</span>
          <input className={input} type="password" autoComplete="new-password" required value={senha} onChange={(e) => setSenha(e.target.value)} autoFocus />
        </label>
        <label className="block">
          <span className={label}>confirmar nova senha</span>
          <input className={input} type="password" autoComplete="new-password" required value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
        </label>
        {erro && <p className="text-sm text-red-500" role="alert">{erro}</p>}
        <button type="submit" className={`${btnPrim} w-full py-2.5`} disabled={salvando}>
          {salvando ? 'salvando…' : 'salvar e entrar'}
        </button>
        <button type="button" onClick={() => supabase.auth.signOut()} className="w-full text-sm text-zinc-500 hover:underline">
          sair
        </button>
      </form>
    </div>
  );
}
