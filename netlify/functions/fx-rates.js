export default async () => {
  const key = process.env.FXAPI_KEY;
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store' };
  if (!key) {
    return new Response(JSON.stringify({ error: 'FXAPI_KEY is not configured on this hosting provider.' }), { status: 503, headers });
  }
  try {
    const upstream = await fetch('https://api.fxapi.com/v1/latest?base_currency=AED&type=fiat', {
      headers: { apikey: key, accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });
    const body = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const providerMessage = typeof body.message === 'string' ? body.message : (typeof body.error === 'string' ? body.error : 'No explanation returned by FXAPI.');
      return new Response(JSON.stringify({
        error: 'FX rate provider request failed.',
        providerStatus: upstream.status,
        providerMessage
      }), { status: upstream.status, headers });
    }
    if (!body?.data || typeof body.data !== 'object') {
      return new Response(JSON.stringify({ error: 'FXAPI returned an unexpected response format.' }), { status: 502, headers });
    }
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60, stale-while-revalidate=120' }
    });
  } catch (error) {
    return new Response(JSON.stringify({
      error: 'FX rate provider is temporarily unavailable.',
      providerMessage: error?.name === 'TimeoutError' ? 'FXAPI request timed out.' : 'Could not connect to FXAPI.'
    }), { status: 502, headers });
  }
};
