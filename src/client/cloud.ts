import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import type { Remote, Row } from './sync';

/** What the link in an email brought us back with, read before the library clears it from the address. */
const back = new URLSearchParams(location.hash.slice(1));
export const arrived = { recovery: back.get('type') === 'recovery', error: back.get('error_code') };

/** Gives up after a while, and lets a save finish even if the page is closing. */
const call: typeof fetch = (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10000), keepalive: document.hidden && typeof init?.body === 'string' && init.body.length < 60000 });
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: call } });

/** One account's hero in the `heroes` table. */
export function heroOf(user: string): Remote {
  const table = async () => {                              // without the right login the database would answer "no such row", which is not the same as "gone"
    const { data } = await supabase.auth.getSession(); if (data.session?.user.id !== user) throw new Error('Not logged in to this account');
    return supabase.from('heroes');
  };
  return {
    async read() { const { data, error } = await (await table()).select('save, revision, writer').eq('user_id', user).maybeSingle(); if (error) throw error; return data as Row | null; },
    async create(save, writer) { const { data, error } = await (await table()).insert({ user_id: user, save, writer }).select('revision').single(); if (error?.code === '23505') return null; if (error) throw error; return data.revision as number; },
    async update(save, writer, from) { const { data, error } = await (await table()).update({ save, writer }).eq('user_id', user).eq('revision', from).select('revision').maybeSingle(); if (error) throw error; return (data?.revision as number | undefined) ?? null; },
    async remove() { const { error } = await (await table()).delete().eq('user_id', user); if (error) throw error; },
  };
}
