import { useRef, useState } from 'react';
import type { Backup } from '../data/backup';
import { paraInput, parseValor } from '../core/money';
import { hoje } from '../core/dates';
import { baixarArquivo, gerarBackup, lerBackup, lerCSV } from '../data/backup';
import { novoId, useStore } from '../store';
import { dadosDemo } from '../data/demo';
import { CampoData, Modal, btnPrim, btnSec, input, label } from './ui';
import { supabase } from '../data/supabase';

export function ConfigModal({ onFechar }: { onFechar: () => void }) {
  const { config, lancamentos, tags, cartoes, salvarConfig, substituirTudo, adicionarVarios } = useStore();
  const [saldo, setSaldo] = useState(paraInput(config.saldoInicialCentavos));
  const [dataSaldo, setDataSaldo] = useState(config.dataSaldoInicial);
  const [limite, setLimite] = useState(paraInput(config.limiteSaldoBaixoCentavos));
  const [limiteAlto, setLimiteAlto] = useState(config.limiteSaldoAltoCentavos ? paraInput(config.limiteSaldoAltoCentavos) : '');
  const [guardado, setGuardado] = useState(paraInput(config.economiasIniciaisCentavos ?? 0));
  const [msg, setMsg] = useState('');
  const [pendente, setPendente] = useState<Backup | null>(null);
  const [resetando, setResetando] = useState(false);
  const ehDemo = import.meta.env.MODE === 'demo';
  // demo: volta para os dados de exemplo (só neste navegador)
  const restaurarExemplo = async () => {
    const d = dadosDemo(hoje(), novoId);
    await substituirTudo(d.config, d.lancamentos, d.tags, []);
    onFechar();
  };
  const jsonRef = useRef<HTMLInputElement>(null);
  const csvRef = useRef<HTMLInputElement>(null);

  const salvar = async () => {
    const s = parseValor(saldo);
    const l = parseValor(limite);
    const g = parseValor(guardado);
    const a = limiteAlto.trim() ? parseValor(limiteAlto) : 0;
    if (a === null) return setMsg('confira o valor do saldo alto.');
    if (a && l !== null && a <= l) return setMsg('o saldo alto precisa ser maior que o saldo baixo.');
    if (s === null || l === null || g === null || !dataSaldo) return setMsg('confira os valores.');
    await salvarConfig({ ...config, saldoInicialCentavos: s, dataSaldoInicial: dataSaldo, limiteSaldoBaixoCentavos: l, limiteSaldoAltoCentavos: a || undefined, economiasIniciaisCentavos: g });
    onFechar();
  };

  const exportar = () => {
    baixarArquivo(`finance-app-backup-${hoje()}.json`, JSON.stringify(gerarBackup(config, lancamentos, tags, cartoes), null, 2));
    setMsg(`backup exportado com ${lancamentos.length} lançamentos.`);
  };

  const importarJSON = async (f: File) => {
    try {
      setPendente(lerBackup(await f.text()));
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const importarCSV = async (f: File) => {
    const { lancamentos: novos, erros } = lerCSV(await f.text(), novoId);
    await adicionarVarios(novos);
    setMsg(`${novos.length} lançamentos importados.${erros.length ? ` ${erros.length} linha(s) ignorada(s): ${erros.slice(0, 3).join(' | ')}` : ''}`);
  };

  const alternarTema = () => {
    const escuro = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('tema', escuro ? 'escuro' : 'claro');
    } catch {
      /* sem armazenamento: vale só nesta sessão */
    }
  };

  return (
    <Modal titulo="configurações" onFechar={onFechar}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={label}>saldo em conta (R$)</span>
            <input className={`${input} num`} inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} />
          </label>
          <label>
            <span className={label}>no início do dia</span>
            <CampoData value={dataSaldo} onChange={setDataSaldo} />
          </label>
        </div>
        <label className="block">
          <span className={label}>já guardado nas economias nessa data (R$) — contado à parte do saldo</span>
          <input className={`${input} num`} inputMode="decimal" value={guardado} onChange={(e) => setGuardado(e.target.value)} />
        </label>
        <div>
          <span className={label}>cores do saldo</span>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="mb-1 flex items-center gap-1.5 text-xs text-zinc-500"><span className="h-3 w-3 rounded-sm bg-[#a16207]" /> baixo: abaixo de R$</span>
              <input className={`${input} num`} inputMode="decimal" value={limite} onChange={(e) => setLimite(e.target.value)} />
            </label>
            <label>
              <span className="mb-1 flex items-center gap-1.5 text-xs text-zinc-500"><span className="h-3 w-3 rounded-sm bg-[#047857]" /> alto: a partir de R$</span>
              <input className={`${input} num`} inputMode="decimal" placeholder="vazio = desligado" value={limiteAlto} onChange={(e) => setLimiteAlto(e.target.value)} />
            </label>
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#b91c1c]" /> negativo</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#a16207]" /> baixo</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#0d9488]" /> normal</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#047857]" /> alto</span>
          </p>
        </div>
        <div className="flex justify-end">
          <button className={btnPrim} onClick={salvar}>salvar</button>
        </div>


        <hr className="border-zinc-200 dark:border-zinc-800" />
        <div>
          <h3 className="mb-1 text-sm font-semibold">backup</h3>
          <p className="mb-3 text-xs text-zinc-500">{supabase ? 'seus dados ficam salvos na sua conta. exportar um backup de vez em quando continua sendo uma boa ideia.' : 'seus dados ficam só neste navegador. exporte um backup pelo menos uma vez por mês.'}</p>
          <div className="flex flex-wrap gap-2">
            <button className={btnSec} onClick={exportar}>exportar json</button>
            <button className={btnSec} onClick={() => jsonRef.current?.click()}>restaurar json</button>
            <button className={btnSec} onClick={() => csvRef.current?.click()}>importar csv</button>
          </div>
          <p className="mt-2 text-xs text-zinc-500">csv: <code>data;tipo;valor;descricao</code> — ex.: <code>18/12/2026;cartao;2.401,30;fatura</code></p>
          {pendente && (
            <div className="mt-3 rounded-lg border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
              <p className="mb-2">substituir todos os dados atuais pelos {pendente.lancamentos.length} lançamentos do backup?</p>
              <div className="flex gap-2">
                <button className={btnPrim} onClick={async () => { await substituirTudo(pendente.config, pendente.lancamentos, pendente.tags ?? [], pendente.cartoes ?? []); onFechar(); }}>substituir</button>
                <button className={btnSec} onClick={() => setPendente(null)}>cancelar</button>
              </div>
            </div>
          )}
          <input ref={jsonRef} type="file" accept=".json,application/json" hidden onChange={(e) => e.target.files?.[0] && importarJSON(e.target.files[0])} />
          <input ref={csvRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && importarCSV(e.target.files[0])} />
        </div>

        {ehDemo && (
          <>
            <hr className="border-zinc-200 dark:border-zinc-800" />
            <div>
              <h3 className="mb-1 text-sm font-semibold">dados de exemplo</h3>
              <p className="mb-3 text-xs text-zinc-500">bagunçou a demo? volte para os dados fictícios do início. só muda neste navegador.</p>
              {resetando ? (
                <div className="rounded-lg border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
                  <p className="mb-2">apagar tudo o que você mudou e restaurar os dados de exemplo?</p>
                  <div className="flex gap-2">
                    <button className={btnPrim} onClick={restaurarExemplo}>restaurar</button>
                    <button className={btnSec} onClick={() => setResetando(false)}>cancelar</button>
                  </div>
                </div>
              ) : (
                <button className={btnSec} onClick={() => setResetando(true)}>restaurar dados de exemplo</button>
              )}
            </div>
          </>
        )}

        <hr className="border-zinc-200 dark:border-zinc-800" />
        <button className={btnSec} onClick={alternarTema}>alternar tema claro/escuro</button>
        {msg && <p className="text-sm text-zinc-600 dark:text-zinc-300">{msg}</p>}
      </div>
    </Modal>
  );
}
