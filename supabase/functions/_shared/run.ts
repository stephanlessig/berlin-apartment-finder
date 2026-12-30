import { createClient } from 'npm:@supabase/supabase-js@2';

export const db = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
/** Stops on a database error instead of carrying on with nothing. */
export async function ok<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
/** Only the schedule may start these functions: it sends a secret that nobody else knows. */
export function serve(run: () => Promise<unknown>) {
  Deno.serve(async req => {
    const want = Deno.env.get('CRON_SECRET');
    if (!want || req.headers.get('x-cron-secret') !== want) return new Response('not allowed', { status: 401 });
    try { return Response.json(await run()); }
    catch (e) { console.error(e); return Response.json({ error: 'failed, see log' }, { status: 500 }); }
  });
}
