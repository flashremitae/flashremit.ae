export default async () => {
  const key = process.env.FXAPI_KEY;
  if (!key) return new Response(JSON.stringify({ error: 'FXAPI_KEY is not configured on this hosting provider.' }), { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  try {
    const upstream = await fetch('https://api.fxapi.com/v1/latest?base_currency=AED&type=fiat', { headers: { apikey: key, accept: 'application/json' } });
    const body = await upstream.json();
    if (!upstream.ok) return new Response(JSON.stringify({ error: 'FX rate provider request failed.' }), { status: upstream.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60, stale-while-revalidate=120' } });
  } catch {
    return new Response(JSON.stringify({ error: 'FX rate provider is temporarily unavailable.' }), { status: 502, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
};
