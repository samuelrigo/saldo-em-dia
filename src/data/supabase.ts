import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** null quando o app roda sem servidor (modo local/demo — a demo nunca usa o Supabase). */
export const supabase: SupabaseClient | null =
  import.meta.env.MODE !== 'demo' && url && chave ? createClient(url, chave) : null;
