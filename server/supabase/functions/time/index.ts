// Supabase Edge Function (Deno): oyun saati. İstemci sayaçlarını (inşaat, antrenman, scout, günlük sınırlar) cihaz saatine değil bu saate göre
// tutar; cihaz saati değiştirilerek sayaçlar oynanamaz. Kimlik gerekmez (yalnız saat döner). Deploy: supabase functions deploy time
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Cache-Control': 'no-store' };
Deno.serve((req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  return new Response(JSON.stringify({ t: Date.now() }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
});
