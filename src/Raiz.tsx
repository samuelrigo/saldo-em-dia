import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import App from './App';
import { Login, TrocarSenha } from './components/Login';
import { supabase } from './data/supabase';
import { repoSupabase } from './data/repoSupabase';
import { repoLocal } from './data/repoLocal';
import { useStore } from './store';

/**
 * Com Supabase configurado: exige login e cada pessoa vê só os próprios dados.
 * Sem Supabase (modo demo/local): abre direto, com os dados no navegador.
 */
export default function Raiz() {
  const iniciar = useStore((s) => s.iniciar);
  const limpar = useStore((s) => s.limpar);
  const [sessao, setSessao] = useState<Session | null | undefined>(supabase ? undefined : null);

  useEffect(() => {
    if (!supabase) {
      iniciar(repoLocal);
      return;
    }
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, [iniciar]);

  const userId = sessao?.user.id;
  const trocarSenha = sessao?.user.user_metadata?.trocar_senha === true;
  useEffect(() => {
    if (supabase && userId && !trocarSenha) iniciar(repoSupabase(supabase, userId));
  }, [userId, trocarSenha, iniciar]);

  if (!supabase) return <App />;
  if (sessao === undefined) return <div className="p-6 text-zinc-500">carregando…</div>;
  if (!sessao) return <Login supabase={supabase} />;
  if (trocarSenha)
    return (
      <TrocarSenha
        supabase={supabase}
        email={sessao.user.email ?? ''}
        nomeInicial={(sessao.user.user_metadata?.nome as string | undefined) ?? ''}
      />
    );
  return (
    <App
      conta={{
        email: sessao.user.email ?? '',
        nome: (sessao.user.user_metadata?.nome as string | undefined) || (sessao.user.email ?? '').split('@')[0],
      }}
      onSair={async () => {
        await supabase!.auth.signOut();
        limpar();
      }}
      onEditarPerfil={async (nome, novaSenha) => {
        const { error } = await supabase!.auth.updateUser({ data: { nome }, ...(novaSenha ? { password: novaSenha } : {}) });
        return error ? error.message : null;
      }}
    />
  );
}
